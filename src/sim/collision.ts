// Port exato de src/physics/collision.rs do astora-server (move_and_collide).
import type { MapInfo } from "../net/protocol";

const COLLISION_EPS = 1e-4;

export class CollisionMap {
  readonly width: number;
  readonly height: number;
  readonly tileSize: number;
  private blocked: Uint8Array;

  constructor(map: MapInfo) {
    this.width = map.width;
    this.height = map.height;
    this.tileSize = map.tile_size;
    this.blocked = new Uint8Array(map.width * map.height);
    for (let y = 0; y < map.height; y++) {
      const row = map.rows[y] ?? "";
      for (let x = 0; x < map.width; x++) {
        const c = row[x] ?? ".";
        // andarilhos: WALL '#', LOW 'o', PIT '~' bloqueiam
        if (c === "#" || c === "o" || c === "~") this.blocked[y * map.width + x] = 1;
      }
    }
  }

  /** Fora do mapa conta como parede. */
  isBlocked(tx: number, ty: number): boolean {
    if (tx < 0 || ty < 0 || tx >= this.width || ty >= this.height) return true;
    return this.blocked[ty * this.width + tx] === 1;
  }
}

export interface Vec2 {
  x: number;
  y: number;
}

function resolveAxisX(px: number, py: number, radius: number, map: CollisionMap): number {
  let x = px;
  const ts = map.tileSize;
  const rSq = radius * radius;
  const minTx = Math.floor((x - radius) / ts);
  const maxTx = Math.floor((x + radius) / ts);
  const minTy = Math.floor((py - radius) / ts);
  const maxTy = Math.floor((py + radius) / ts);
  for (let ty = minTy; ty <= maxTy; ty++) {
    for (let tx = minTx; tx <= maxTx; tx++) {
      if (!map.isBlocked(tx, ty)) continue;
      const left = tx * ts;
      const right = left + ts;
      const top = ty * ts;
      const bottom = top + ts;
      const cx = Math.min(Math.max(x, left), right);
      const cy = Math.min(Math.max(py, top), bottom);
      const dx = x - cx;
      const dy = py - cy;
      if (dx * dx + dy * dy < rSq - COLLISION_EPS) {
        const push = Math.sqrt(Math.max(rSq - dy * dy, 0));
        const center = left + ts * 0.5;
        x = x < center ? left - push : right + push;
      }
    }
  }
  return x;
}

function resolveAxisY(px: number, py: number, radius: number, map: CollisionMap): number {
  let y = py;
  const ts = map.tileSize;
  const rSq = radius * radius;
  const minTx = Math.floor((px - radius) / ts);
  const maxTx = Math.floor((px + radius) / ts);
  const minTy = Math.floor((y - radius) / ts);
  const maxTy = Math.floor((y + radius) / ts);
  for (let ty = minTy; ty <= maxTy; ty++) {
    for (let tx = minTx; tx <= maxTx; tx++) {
      if (!map.isBlocked(tx, ty)) continue;
      const left = tx * ts;
      const right = left + ts;
      const top = ty * ts;
      const bottom = top + ts;
      const cx = Math.min(Math.max(px, left), right);
      const cy = Math.min(Math.max(y, top), bottom);
      const dx = px - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy < rSq - COLLISION_EPS) {
        const push = Math.sqrt(Math.max(rSq - dx * dx, 0));
        const center = top + ts * 0.5;
        y = y < center ? top - push : bottom + push;
      }
    }
  }
  return y;
}

export function moveAndCollide(pos: Vec2, vx: number, vy: number, dt: number, radius: number, map: CollisionMap): Vec2 {
  const dispX = vx * dt;
  const dispY = vy * dt;
  const dist = Math.hypot(dispX, dispY);
  if (dist <= 1e-6) return { x: pos.x, y: pos.y };
  const maxStep = Math.max(radius * 0.5, 1);
  const steps = Math.max(Math.ceil(dist / maxStep), 1);
  const sx = dispX / steps;
  const sy = dispY / steps;
  let x = pos.x;
  let y = pos.y;
  for (let i = 0; i < steps; i++) {
    if (sx !== 0) {
      x += sx;
      x = resolveAxisX(x, y, radius, map);
    }
    if (sy !== 0) {
      y += sy;
      y = resolveAxisY(x, y, radius, map);
    }
  }
  return { x, y };
}
