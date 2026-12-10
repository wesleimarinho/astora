// Função da Vercel que recebe o registro de cada partida e grava no MongoDB Atlas.
// A conexão vem da variável de ambiente MONGODB_URI (nunca vai para o navegador).
import { MongoClient } from 'mongodb';

const DB_NAME = process.env.MONGODB_DB || 'astora';
const COLLECTION = 'runs';
const MAX_BODY = 64 * 1024;
const RESULTS = new Set(['venceu', 'morreu', 'abandonou']);
const REASONS = new Set(['vitoria', 'morte', 'nova_run', 'fechou_pagina']);

let clientPromise = null;
let indexesReady = false;

async function getCollection() {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI não configurada');
  if (!clientPromise) {
    clientPromise = new MongoClient(process.env.MONGODB_URI, { maxPoolSize: 5 }).connect();
    clientPromise.catch(() => {
      clientPromise = null;
    });
  }
  const client = await clientPromise;
  const col = client.db(DB_NAME).collection(COLLECTION);
  if (!indexesReady) {
    indexesReady = true;
    await Promise.all([
      col.createIndex({ startedAt: -1 }),
      col.createIndex({ status: 1, startedAt: -1 })
    ]).catch(() => {
      indexesReady = false;
    });
  }
  return col;
}

const int = (v, min = 0, max = 1e6) =>
  Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : null;
const str = (v, max = 60) => (typeof v === 'string' ? v.slice(0, max) : null);
const bool = (v) => Boolean(v);

function cleanItems(items) {
  if (!Array.isArray(items)) return [];
  return items.slice(0, 300).map((it) => ({
    kind: str(it?.kind, 40),
    floor: int(it?.floor, 0, 99),
    room: str(it?.room),
    by: str(it?.by, 20)
  }));
}

function cleanInventory(inv) {
  if (!Array.isArray(inv)) return [];
  return inv.slice(0, 2).map((p) => {
    const weapons = {};
    for (const w of ['slingshot', 'boleadeira', 'boomerang', 'laser']) {
      const n = int(p?.weapons?.[w], 0, 99);
      if (n) weapons[w] = n;
    }
    return {
      label: str(p?.label, 20),
      dead: bool(p?.dead),
      hp: Number.isFinite(p?.hp) ? Math.max(0, Math.min(99, p.hp)) : null,
      maxHp: int(p?.maxHp, 0, 99),
      weapon: str(p?.weapon, 20),
      weapons,
      lavaBucket: bool(p?.lavaBucket),
      babyFly: bool(p?.babyFly),
      albinoCaterpillar: bool(p?.albinoCaterpillar),
      goldenTamarin: bool(p?.goldenTamarin)
    };
  });
}

function progress(b) {
  return {
    floorReached: int(b.floor, 0, 99),
    kills: int(b.kills),
    roomsCleared: int(b.roomsCleared),
    keys: int(b.keys, 0, 999),
    lastRoom: str(b.room),
    durationSec: int(b.durationSec, 0, 7 * 24 * 3600),
    items: cleanItems(b.items),
    inventory: cleanInventory(b.inventory)
  };
}

async function readBody(req) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body;
  let raw = typeof req.body === 'string' ? req.body : Buffer.isBuffer(req.body) ? req.body.toString('utf8') : '';
  if (!raw) {
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > MAX_BODY) throw new Error('corpo grande demais');
    }
  }
  if (raw.length > MAX_BODY) throw new Error('corpo grande demais');
  return JSON.parse(raw || '{}');
}

export default async function handler(req, res) {
  if (req.method === 'GET') {
    // checagem de saúde: confirma a conexão com o banco sem gravar nada
    try {
      const col = await getCollection();
      const runs = await col.estimatedDocumentCount();
      return res.status(200).json({ ok: true, db: DB_NAME, collection: COLLECTION, runs });
    } catch (err) {
      console.error('runs: checagem falhou', err.message);
      return res.status(503).json({ ok: false, error: 'banco indisponível' });
    }
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'use POST' });
  }

  let b;
  try {
    b = await readBody(req);
  } catch {
    return res.status(400).json({ error: 'json inválido' });
  }

  const runId = str(b?.runId, 64);
  if (!runId || !/^[A-Za-z0-9-]{8,64}$/.test(runId)) {
    return res.status(400).json({ error: 'runId inválido' });
  }

  const now = new Date();
  let col;
  try {
    col = await getCollection();
  } catch (err) {
    console.error('runs: sem conexão com o banco', err.message);
    return res.status(503).json({ error: 'banco indisponível' });
  }

  try {
    if (b.type === 'start') {
      await col.updateOne(
        { _id: runId },
        {
          $setOnInsert: {
            _id: runId,
            startedAt: now,
            status: 'em_andamento',
            players: b.players === 2 ? 2 : 1,
            device: b.device === 'touch' ? 'touch' : 'desktop',
            endedAt: null
          }
        },
        { upsert: true }
      );
    } else if (b.type === 'checkpoint') {
      // só atualiza partida que ainda está em andamento
      await col.updateOne(
        { _id: runId, status: 'em_andamento' },
        { $set: { ...progress(b), lastSeenAt: now } }
      );
    } else if (b.type === 'end') {
      if (!RESULTS.has(b.result) || !REASONS.has(b.reason)) {
        return res.status(400).json({ error: 'resultado inválido' });
      }
      const result = await col.updateOne(
        { _id: runId, status: 'em_andamento' },
        { $set: { ...progress(b), status: b.result, endReason: b.reason, endedAt: now, lastSeenAt: now } }
      );
      if (result.matchedCount === 0) {
        // o "start" não chegou: grava a partida inteira de uma vez (ignora se já foi encerrada)
        await col
          .insertOne({
            _id: runId,
            startedAt: new Date(now.getTime() - (int(b.durationSec, 0) || 0) * 1000),
            players: null,
            device: null,
            ...progress(b),
            status: b.result,
            endReason: b.reason,
            endedAt: now,
            lastSeenAt: now
          })
          .catch((err) => {
            if (err?.code !== 11000) throw err;
          });
      }
    } else {
      return res.status(400).json({ error: 'type inválido' });
    }
  } catch (err) {
    console.error('runs: erro ao gravar', err.message);
    return res.status(500).json({ error: 'erro ao gravar' });
  }

  return res.status(204).end();
}
