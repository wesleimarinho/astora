import { describe, expect, it } from "vitest";
import { lerp, lerpAngle, SnapshotBuffer } from "./interpolation";
import type { EnemySnapshot, PlayerSnapshot, SnapshotMessage } from "./protocol";

function player(id: number, x: number, y: number, facing = 0): PlayerSnapshot {
  return {
    id, name: "p", team: 0, x, y, facing, moving: false, hp: 1, max_hp: 1, mana: 0, max_mana: 0,
    es: 0, max_es: 0, dead: false, casting: null, cooldowns: [], last_seq: 0, last_skill: null,
  };
}
function snap(tick: number, players: PlayerSnapshot[], enemies: EnemySnapshot[] = []): SnapshotMessage {
  return { type: "snapshot", tick, players, enemies, projectiles: [], events: [] };
}

describe("lerp", () => {
  it("interpola linearmente", () => {
    expect(lerp(0, 10, 0.25)).toBe(2.5);
  });
});

describe("lerpAngle", () => {
  it("pega o caminho curto atravessando pi", () => {
    const r = lerpAngle(Math.PI - 0.1, -Math.PI + 0.1, 0.5);
    expect(Math.abs(Math.abs(r) - Math.PI)).toBeLessThan(1e-9);
  });
  it("interpola normal", () => {
    expect(lerpAngle(0, 1, 0.5)).toBeCloseTo(0.5);
  });
});

describe("SnapshotBuffer", () => {
  it("retorna null vazio", () => {
    expect(new SnapshotBuffer().sample(0)).toBeNull();
  });
  it("interpola entre dois snapshots com atraso de 100 ms", () => {
    const b = new SnapshotBuffer(100);
    b.push(snap(1, [player(1, 0, 0)]), 1000);
    b.push(snap(2, [player(1, 10, 20)]), 1040);
    const s = b.sample(1120)!; // alvo 1020 -> t = 0.5
    expect(s.players[0]!.x).toBeCloseTo(5);
    expect(s.players[0]!.y).toBeCloseTo(10);
  });
  it("segura o ultimo snapshot quando o alvo passa do fim", () => {
    const b = new SnapshotBuffer(100);
    b.push(snap(1, [player(1, 0, 0)]), 1000);
    b.push(snap(2, [player(1, 10, 0)]), 1040);
    expect(b.sample(5000)!.players[0]!.x).toBe(10);
  });
  it("entidade nova aparece sem interpolar", () => {
    const b = new SnapshotBuffer(0);
    b.push(snap(1, [player(1, 0, 0)]), 1000);
    b.push(snap(2, [player(1, 10, 0), player(2, 50, 50)]), 1040);
    const s = b.sample(1020)!;
    expect(s.players.find((p) => p.id === 2)!.x).toBe(50);
  });
  it("interpola facing pelo caminho curto", () => {
    const b = new SnapshotBuffer(0);
    b.push(snap(1, [player(1, 0, 0, Math.PI - 0.1)]), 1000);
    b.push(snap(2, [player(1, 0, 0, -Math.PI + 0.1)]), 1040);
    const f = b.sample(1020)!.players[0]!.facing;
    expect(Math.abs(Math.abs(f) - Math.PI)).toBeLessThan(1e-6);
  });
});
