// Predição do jogador local + reconciliação com o servidor (tick fixo de 40 ms).
import type { PlayerSnapshot } from "../net/protocol";
import { type CollisionMap, moveAndCollide } from "./collision";

export const PLAYER_RADIUS = 18;
export const DEFAULT_MOVE_SPEED = 235;
const SNAP_DIST = 96;
const HISTORY_MAX = 50;
const OFFSET_TAU_MS = 100;
const FALLBACK_BLEND = 0.1;

/** skill_id -> ticks de conjuração e ticks de cooldown (a partir do disparo). */
const SKILLS: Record<number, { castTicks: number; cdTicks: number }> = {
  1: { castTicks: 6, cdTicks: 0 },
  2: { castTicks: 13, cdTicks: 25 },
};

interface TickRecord {
  seq: number;
  dir: number | null;
  frozen: boolean;
}

export class Predictor {
  pos = { x: 0, y: 0 };
  prevPos = { x: 0, y: 0 };
  renderOffset = { x: 0, y: 0 };
  facing = 0;
  moving = false;
  dead = false;
  moveSpeed = DEFAULT_MOVE_SPEED;
  /** Magnitude da última correção de reconciliação (px). */
  lastError = 0;

  private clientTick = 0;
  private dir: number | null = null;
  private currentSeq = 0;
  private castFrom = 0;
  private castUntil = 0;
  private readyAt = new Map<number, number>();
  private history: TickRecord[] = [];
  private initialized = false;
  private wasDead = false;

  readonly tickMs: number;
  private readonly dt: number;

  constructor(private map: CollisionMap, tickRate = 25) {
    this.tickMs = 1000 / tickRate;
    this.dt = 1 / tickRate;
  }

  get ready(): boolean {
    return this.initialized;
  }

  setMoveSpeed(v: number): void {
    if (Number.isFinite(v) && v > 0) this.moveSpeed = v;
  }

  setMove(dir: number | null, seq: number): void {
    this.dir = dir;
    this.currentSeq = seq;
    if (dir !== null) this.facing = dir;
  }

  useSkill(skillId: number, dir: number, seq: number): void {
    this.currentSeq = seq;
    if (this.dead) return;
    if (this.clientTick < this.castUntil) return;
    if (this.clientTick < (this.readyAt.get(skillId) ?? 0)) return;
    this.facing = dir;
    const sk = SKILLS[skillId];
    if (!sk) return;
    // o tick que aplica a skill ainda move; os cast_ticks seguintes ficam congelados
    this.castFrom = this.clientTick + 1;
    this.castUntil = this.castFrom + sk.castTicks;
    this.readyAt.set(skillId, this.castUntil + sk.cdTicks);
  }

  private step(pos: { x: number; y: number }, r: TickRecord): { x: number; y: number } {
    if (r.dir === null || r.frozen) return pos;
    return moveAndCollide(
      pos,
      Math.cos(r.dir) * this.moveSpeed,
      Math.sin(r.dir) * this.moveSpeed,
      this.dt,
      PLAYER_RADIUS,
      this.map,
    );
  }

  tick(): void {
    if (!this.initialized || this.dead) {
      this.prevPos = { ...this.pos };
      this.moving = false;
      return;
    }
    const frozen = this.clientTick >= this.castFrom && this.clientTick < this.castUntil;
    const rec: TickRecord = { seq: this.currentSeq, dir: this.dir, frozen };
    this.history.push(rec);
    if (this.history.length > HISTORY_MAX) this.history.shift();
    this.prevPos = { ...this.pos };
    this.pos = this.step(this.pos, rec);
    this.moving = rec.dir !== null && !rec.frozen;
    if (this.moving) this.facing = rec.dir as number;
    this.clientTick++;
  }

  private snap(x: number, y: number): void {
    this.pos = { x, y };
    this.prevPos = { x, y };
    this.renderOffset = { x: 0, y: 0 };
  }

  /** Chamar a cada snapshot com o jogador local (dado cru do servidor). */
  onServerState(me: PlayerSnapshot): void {
    if (me.dead) {
      this.dead = true;
      this.wasDead = true;
      this.history = [];
      this.initialized = true;
      this.moving = false;
      this.snap(me.x, me.y);
      return;
    }
    if (!this.initialized || this.wasDead) {
      this.dead = false;
      this.wasDead = false;
      this.initialized = true;
      this.history = [];
      this.lastError = 0;
      this.snap(me.x, me.y);
      return;
    }
    this.dead = false;

    if (me.last_seq > this.currentSeq) {
      // seq reiniciado (reconexão)
      this.history = [];
      this.lastError = 0;
      this.snap(me.x, me.y);
      return;
    }

    let newPos: { x: number; y: number };
    if (me.ack_ticks === undefined) {
      const dx = me.x - this.pos.x;
      const dy = me.y - this.pos.y;
      if (Math.hypot(dx, dy) > SNAP_DIST) {
        this.lastError = 0;
        this.snap(me.x, me.y);
        return;
      }
      newPos = { x: this.pos.x + dx * FALLBACK_BLEND, y: this.pos.y + dy * FALLBACK_BLEND };
    } else {
      this.history = this.history.filter((r) => r.seq >= me.last_seq);
      let skip = me.ack_ticks;
      newPos = { x: me.x, y: me.y };
      for (const r of this.history) {
        if (r.seq === me.last_seq && skip > 0) {
          skip--;
          continue;
        }
        newPos = this.step(newPos, r);
      }
    }

    const ex = this.pos.x - newPos.x;
    const ey = this.pos.y - newPos.y;
    const err = Math.hypot(ex, ey);
    this.lastError = err;
    if (err > SNAP_DIST) {
      this.snap(newPos.x, newPos.y);
      return;
    }
    this.renderOffset.x += ex;
    this.renderOffset.y += ey;
    this.prevPos = { x: this.prevPos.x - ex, y: this.prevPos.y - ey };
    this.pos = newPos;
  }

  /** Posição de render: interpolação entre ticks + offset de correção que decai. */
  renderPos(alpha: number, dtMs: number): { x: number; y: number } {
    const k = Math.exp(-dtMs / OFFSET_TAU_MS);
    this.renderOffset.x *= k;
    this.renderOffset.y *= k;
    const a = Math.max(0, Math.min(1, alpha));
    return {
      x: this.prevPos.x + (this.pos.x - this.prevPos.x) * a + this.renderOffset.x,
      y: this.prevPos.y + (this.pos.y - this.prevPos.y) * a + this.renderOffset.y,
    };
  }
}
