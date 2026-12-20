import { describe, expect, it } from "vitest";
import type { PlayerSnapshot } from "../net/protocol";
import { CollisionMap } from "./collision";
import { Predictor } from "./prediction";

const rows = Array.from({ length: 20 }, (_, y) => (y === 0 || y === 19 ? "#".repeat(40) : "#" + ".".repeat(38) + "#"));
const map = new CollisionMap({ width: 40, height: 20, tile_size: 32, rows });
const STEP = 235 * 0.04;

function snap(over: Partial<PlayerSnapshot>): PlayerSnapshot {
  return {
    id: 1, name: "a", team: 0, x: 100, y: 300, facing: 0, moving: false, hp: 1, max_hp: 1, mana: 0, max_mana: 0,
    es: 0, max_es: 0, dead: false, casting: null, cooldowns: [], last_seq: 0, last_skill: null, ...over,
  };
}
function mkPred(): Predictor {
  const p = new Predictor(map, 25);
  p.onServerState(snap({}));
  return p;
}

describe("Predictor", () => {
  it("(a) sem latência: reconciliar com o resultado próprio dá erro zero", () => {
    const p = mkPred();
    p.setMove(0, 1);
    for (let i = 0; i < 8; i++) p.tick();
    // servidor simulou os 5 primeiros ticks do seq 1
    p.onServerState(snap({ x: 100 + 5 * STEP, last_seq: 1, ack_ticks: 5 }));
    expect(p.lastError).toBeLessThan(1e-6);
    expect(p.pos.x).toBeCloseTo(100 + 8 * STEP, 5);
  });

  it("(b) replay pula exatamente ack_ticks e simula o resto", () => {
    const p = mkPred();
    p.setMove(0, 1);
    for (let i = 0; i < 10; i++) p.tick();
    p.onServerState(snap({ x: 100 + 6 * STEP, last_seq: 1, ack_ticks: 6 }));
    expect(p.pos.x).toBeCloseTo(100 + 10 * STEP, 5);
    expect(p.lastError).toBeLessThan(1e-6);
    // reconciliar de novo é idempotente
    p.onServerState(snap({ x: 100 + 6 * STEP, last_seq: 1, ack_ticks: 6 }));
    expect(p.pos.x).toBeCloseTo(100 + 10 * STEP, 5);
  });

  it("(c) servidor 5px fora: erro ~5 e offset decai", () => {
    const p = mkPred();
    p.setMove(0, 1);
    for (let i = 0; i < 4; i++) p.tick();
    p.onServerState(snap({ x: 100 + 4 * STEP - 5, last_seq: 1, ack_ticks: 4 }));
    expect(p.lastError).toBeCloseTo(5, 4);
    const r0 = p.renderPos(1, 0);
    expect(Math.abs(p.renderOffset.x)).toBeCloseTo(5, 4);
    expect(r0.x).toBeCloseTo(100 + 4 * STEP, 4); // sem salto visual
    for (let i = 0; i < 20; i++) p.renderPos(1, 16);
    expect(Math.abs(p.renderOffset.x)).toBeLessThan(0.5);
  });

  it("(d) erro > 96px: snap", () => {
    const p = mkPred();
    p.setMove(0, 1);
    for (let i = 0; i < 4; i++) p.tick();
    p.onServerState(snap({ x: 500, y: 300, last_seq: 1, ack_ticks: 4 }));
    expect(p.pos.x).toBe(500);
    expect(p.prevPos.x).toBe(500);
    expect(p.renderOffset.x).toBe(0);
  });

  it("(e) Golpe: o tick que aplica move; os 6 seguintes congelam", () => {
    const p = mkPred();
    p.setMove(0, 1);
    p.tick();
    p.useSkill(1, 0, 2);
    const x0 = p.pos.x;
    p.tick(); // tick de aplicação ainda move
    expect(p.pos.x).toBeCloseTo(x0 + STEP, 5);
    const x1 = p.pos.x;
    for (let i = 0; i < 6; i++) p.tick();
    expect(p.pos.x).toBeCloseTo(x1, 5);
    p.tick();
    expect(p.pos.x).toBeCloseTo(x1 + STEP, 5);
  });

  it("(f) morto: sem predição, usa posição do servidor", () => {
    const p = mkPred();
    p.setMove(0, 1);
    p.tick();
    p.onServerState(snap({ x: 300, y: 200, dead: true, last_seq: 1, ack_ticks: 1 }));
    p.tick();
    p.tick();
    expect(p.pos).toEqual({ x: 300, y: 200 });
    p.onServerState(snap({ x: 320, y: 220, last_seq: 1, ack_ticks: 1 }));
    expect(p.pos).toEqual({ x: 320, y: 220 });
  });
});
