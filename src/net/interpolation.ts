import type { EnemySnapshot, PlayerSnapshot, ProjectileSnapshot, SnapshotMessage } from "./protocol";

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function lerpAngle(a: number, b: number, t: number): number {
  let diff = (b - a) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

interface Stamped {
  recvTime: number;
  snap: SnapshotMessage;
}

export interface InterpolatedState {
  players: PlayerSnapshot[];
  enemies: EnemySnapshot[];
  projectiles: ProjectileSnapshot[];
  /** Snapshot mais recente (para HUD, cooldowns, etc). */
  latest: SnapshotMessage;
  /** Snapshot imediatamente anterior ao instante renderizado (para detectar movimento). */
  from: SnapshotMessage;
}

type Pos = { id: number; x: number; y: number; facing?: number };

function mix<T extends Pos>(a: T[], b: T[], t: number): T[] {
  const prev = new Map(a.map((e) => [e.id, e]));
  return b.map((e) => {
    const p = prev.get(e.id);
    if (!p) return e;
    const out = { ...e, x: lerp(p.x, e.x, t), y: lerp(p.y, e.y, t) };
    if (typeof e.facing === "number" && typeof p.facing === "number") {
      out.facing = lerpAngle(p.facing, e.facing, t);
    }
    return out;
  });
}

/** Buffer de snapshots renderizado `delayMs` no passado. */
export class SnapshotBuffer {
  private buf: Stamped[] = [];
  constructor(public delayMs = 100, private maxLen = 40) {}

  push(snap: SnapshotMessage, recvTime: number): void {
    this.buf.push({ snap, recvTime });
    if (this.buf.length > this.maxLen) this.buf.shift();
  }

  clear(): void {
    this.buf = [];
  }

  get size(): number {
    return this.buf.length;
  }

  sample(now: number): InterpolatedState | null {
    const n = this.buf.length;
    if (n === 0) return null;
    const target = now - this.delayMs;
    const last = this.buf[n - 1]!;
    const first = this.buf[0]!;
    if (n === 1 || target <= first.recvTime) {
      return { ...pick(first.snap), latest: last.snap, from: first.snap };
    }
    if (target >= last.recvTime) {
      // sem snapshot mais novo: segura o último (sem extrapolar)
      return { ...pick(last.snap), latest: last.snap, from: n > 1 ? this.buf[n - 2]!.snap : last.snap };
    }
    let i = n - 2;
    while (i > 0 && this.buf[i]!.recvTime > target) i--;
    const a = this.buf[i]!;
    const b = this.buf[i + 1]!;
    const span = b.recvTime - a.recvTime;
    const t = span > 0 ? Math.min(1, Math.max(0, (target - a.recvTime) / span)) : 1;
    return {
      players: mix(a.snap.players, b.snap.players, t),
      enemies: mix(a.snap.enemies, b.snap.enemies, t),
      projectiles: mix(a.snap.projectiles, b.snap.projectiles, t),
      latest: last.snap,
      from: a.snap,
    };
  }
}

function pick(s: SnapshotMessage) {
  return { players: s.players, enemies: s.enemies, projectiles: s.projectiles };
}
