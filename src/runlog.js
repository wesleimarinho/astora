// Registro de partidas: manda início e fim de cada run para /api/runs.
// O navegador nunca fala direto com o banco; quem grava é a função da Vercel.

const ENDPOINT = '/api/runs';
const WEAPONS = ['slingshot', 'boleadeira', 'boomerang', 'laser'];

function newRunId() {
  if (window.crypto?.randomUUID) return window.crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

function send(payload, { beacon = false } = {}) {
  const body = JSON.stringify(payload);
  try {
    if (beacon && navigator.sendBeacon) {
      const ok = navigator.sendBeacon(ENDPOINT, new Blob([body], { type: 'application/json' }));
      if (ok) return;
    }
    fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true
    }).catch(() => {});
  } catch {
    // registro nunca pode quebrar o jogo
  }
}

function playerInventory(p) {
  const weapons = {};
  for (const w of WEAPONS) {
    const n = p.weaponCounts?.[w] || 0;
    if (n > 0) weapons[w] = n;
  }
  return {
    label: p.label || null,
    dead: Boolean(p.dead),
    hp: p.hp,
    maxHp: p.maxHp,
    weapon: p.weapon,
    weapons,
    lavaBucket: Boolean(p.hasLavaBucket),
    babyFly: Boolean(p.hasBabyFly),
    albinoCaterpillar: Boolean(p.hasAlbinoCaterpillar),
    goldenTamarin: Boolean(p.hasGoldenTamarin)
  };
}

export class RunLogger {
  constructor(engine, { isTouch = () => false } = {}) {
    this.engine = engine;
    this.isTouch = isTouch;
    this.current = null; // { runId, startedAt }
  }

  _snapshot() {
    const s = this.engine.state;
    if (!s) return {};
    return {
      floor: s.floor,
      kills: s.kills,
      roomsCleared: s.roomsCleared,
      keys: s.keys,
      room: s.room?.title || null,
      items: (s.pickupLog || []).slice(0, 300),
      inventory: s.players.map(playerInventory)
    };
  }

  start() {
    const s = this.engine.state;
    if (!s) return;
    this.current = { runId: newRunId(), startedAt: Date.now() };
    send({
      type: 'start',
      runId: this.current.runId,
      players: s.players.length,
      device: this.isTouch() ? 'touch' : 'desktop'
    });
  }

  // result: 'venceu' | 'morreu' | 'abandonou'
  // reason: 'vitoria' | 'morte' | 'nova_run' | 'fechou_pagina'
  end(result, reason, { beacon = false } = {}) {
    if (!this.current) return;
    const { runId, startedAt } = this.current;
    this.current = null;
    send(
      {
        type: 'end',
        runId,
        result,
        reason,
        durationSec: Math.round((Date.now() - startedAt) / 1000),
        ...this._snapshot()
      },
      { beacon }
    );
  }

  // Foto do andamento quando a aba some (celular pode matar a aba sem aviso).
  checkpoint() {
    if (!this.current) return;
    send(
      {
        type: 'checkpoint',
        runId: this.current.runId,
        durationSec: Math.round((Date.now() - this.current.startedAt) / 1000),
        ...this._snapshot()
      },
      { beacon: true }
    );
  }

  get active() {
    return Boolean(this.current);
  }
}
