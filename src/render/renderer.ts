import type { InterpolatedState } from "../net/interpolation";
import type { CastingSnapshot, MapInfo } from "../net/protocol";
import { Effects } from "./effects";
import { INK, renderMapToCanvas } from "./map";
import { pickEnemyAnim, pickPlayerAnim, SPRITE_FOR_KIND, SpriteBank } from "./sprites";

export interface Camera {
  x: number;
  y: number;
  zoom: number;
}

export function screenToWorld(cam: Camera, cssW: number, cssH: number, sx: number, sy: number): { x: number; y: number } {
  return { x: cam.x + (sx - cssW / 2) / cam.zoom, y: cam.y + (sy - cssH / 2) / cam.zoom };
}

export function computeZoom(cssW: number, cssH: number): number {
  return Math.max(1.2, Math.min(2.6, Math.min(cssW, cssH) / 340));
}

/** Posição/orientação do jogador local vindas da predição. */
export interface LocalOverride {
  x: number;
  y: number;
  facing: number;
  moving: boolean;
}

export class Renderer {
  readonly effects = new Effects(100);
  readonly sprites = new SpriteBank();
  camera: Camera = { x: 0, y: 0, zoom: 2 };
  cssW = 0;
  cssH = 0;
  private dpr = 1;
  private ctx: CanvasRenderingContext2D;
  private mapCanvas: HTMLCanvasElement | null = null;
  private map: MapInfo | null = null;
  private lastPos = new Map<number, { x: number; y: number; movingUntil: number }>();
  private flashUntil = new Map<number, number>();
  private lastSkill = new Map<number, string>();

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext("2d")!;
    this.resize();
    window.addEventListener("resize", () => this.resize());
  }

  resize(): void {
    this.dpr = window.devicePixelRatio || 1;
    this.cssW = window.innerWidth;
    this.cssH = window.innerHeight;
    this.canvas.width = Math.floor(this.cssW * this.dpr);
    this.canvas.height = Math.floor(this.cssH * this.dpr);
    this.camera.zoom = computeZoom(this.cssW, this.cssH);
  }

  setMap(map: MapInfo): void {
    this.map = map;
    this.mapCanvas = renderMapToCanvas(map);
    this.camera.x = (map.width * map.tile_size) / 2;
    this.camera.y = (map.height * map.tile_size) / 2;
  }

  /** Posição interpolada do jogador local (null se ainda não existe). */
  draw(
    state: InterpolatedState | null,
    myId: number | null,
    now: number,
    localOverride?: LocalOverride,
  ): { x: number; y: number } | null {
    const ctx = this.ctx;
    const dpr = this.dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#1b1715";
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    if (!this.map || !this.mapCanvas) return null;

    let me: { x: number; y: number } | null = null;
    if (state) {
      const mine = state.players.find((p) => p.id === myId);
      if (mine) {
        if (localOverride && !mine.dead) {
          me = { x: localOverride.x, y: localOverride.y };
        } else {
          me = { x: mine.x, y: mine.y };
        }
        this.camera.x = me.x;
        this.camera.y = me.y;
      }
    }

    const cam = this.camera;
    const s = dpr * cam.zoom;
    ctx.setTransform(s, 0, 0, s, (this.cssW / 2 - cam.x * cam.zoom) * dpr, (this.cssH / 2 - cam.y * cam.zoom) * dpr);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.mapCanvas, 0, 0);
    ctx.imageSmoothingEnabled = true;

    if (!state) return me;
    const timeSec = now / 1000;

    // detecta skill recente (flash/animação de ataque) nos jogadores
    for (const p of state.players) {
      const key = p.last_skill ? `${p.last_skill[0]}:${p.last_skill[1]}` : null;
      if (key && this.lastSkill.get(p.id) !== key) {
        this.lastSkill.set(p.id, key);
        this.flashUntil.set(p.id, now + 280);
      }
    }

    type Item = { y: number; draw: () => void };
    const items: Item[] = [];

    for (const e of state.enemies) {
      items.push({ y: e.y, draw: () => this.drawEnemy(e, now, timeSec) });
    }
    for (const p0 of state.players) {
      const p =
        localOverride && p0.id === myId && !p0.dead
          ? { ...p0, x: localOverride.x, y: localOverride.y, facing: localOverride.facing, moving: localOverride.moving }
          : p0;
      items.push({ y: p.y, draw: () => this.drawPlayer(p, p.id === myId, now, timeSec, p !== p0) });
    }
    items.sort((a, b) => a.y - b.y);
    for (const it of items) it.draw();

    for (const pr of state.projectiles) {
      ctx.fillStyle = "rgba(0,0,0,0.3)";
      ctx.beginPath();
      ctx.ellipse(pr.x, pr.y + 8, 5, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
      const pulse = 1 + Math.sin(timeSec * 20 + pr.id) * 0.12;
      ctx.fillStyle = "#fb923c";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, 7 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#fde047";
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    this.effects.draw(ctx, now);
    this.pruneLastPos(state);
    return me;
  }

  private pruneLastPos(state: InterpolatedState): void {
    if (this.lastPos.size < 200) return;
    const ids = new Set([...state.players, ...state.enemies].map((e) => e.id));
    for (const id of this.lastPos.keys()) if (!ids.has(id)) this.lastPos.delete(id);
  }

  private isMoving(id: number, x: number, y: number, now: number): boolean {
    const prev = this.lastPos.get(id);
    let movingUntil = prev?.movingUntil ?? 0;
    if (prev && Math.hypot(x - prev.x, y - prev.y) > 0.15) movingUntil = now + 120;
    this.lastPos.set(id, { x, y, movingUntil });
    return movingUntil > now;
  }

  private shadow(x: number, y: number, r: number): void {
    const ctx = this.ctx;
    ctx.fillStyle = "rgba(0,0,0,0.32)";
    ctx.beginPath();
    ctx.ellipse(x, y + r * 0.7, r * 0.9, r * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawEnemy(e: InterpolatedState["enemies"][number], now: number, timeSec: number): void {
    const ctx = this.ctx;
    const r = e.kind === "bat" ? 12 : 16;
    const moving = this.isMoving(e.id, e.x, e.y, now);
    const fy = e.flying ? -8 : 0;
    ctx.globalAlpha = e.dead ? 0.35 : 1;
    this.shadow(e.x, e.y + (e.flying ? 6 : 0), r);
    const spec = SPRITE_FOR_KIND[e.kind];
    const anim = pickEnemyAnim(e.facing, moving, !!e.casting);
    const ok = spec ? this.sprites.draw(ctx, spec.id, anim.name, timeSec + e.id * 0.13, e.x, e.y + fy, spec.size, anim.flip) : false;
    if (!ok) this.fallbackCircle(e.x, e.y + fy, r, e.flying ? "rgba(176,108,255,0.85)" : "#e05252", e.facing);
    ctx.globalAlpha = 1;
    if (!e.dead) {
      this.bars(e.x, e.y + fy - r - 8, Math.max(24, r * 2), e.hp, e.max_hp, e.es, e.max_es, 0, 0);
      this.castBar(e.x, e.y + fy + r + 4, Math.max(26, r * 2), e.casting);
    }
  }

  private drawPlayer(p: InterpolatedState["players"][number], mine: boolean, now: number, timeSec: number, predicted = false): void {
    const ctx = this.ctx;
    const r = 18;
    // com predição, "moving" vem do preditor (o heurístico de posição jitteraria com a correção)
    const moving = predicted ? p.moving : p.moving || this.isMoving(p.id, p.x, p.y, now);
    const flashing = (this.flashUntil.get(p.id) ?? 0) > now;
    const skillId = flashing && p.last_skill ? p.last_skill[0] : null;
    ctx.globalAlpha = p.dead ? 0.35 : 1;
    this.shadow(p.x, p.y, r);
    const anim = pickPlayerAnim(p.facing, moving, skillId);
    const spec = SPRITE_FOR_KIND.player!;
    const ok = this.sprites.draw(ctx, spec.id, anim.name, timeSec, p.x, p.y - 4, spec.size, anim.flip, false);
    if (!ok) this.fallbackCircle(p.x, p.y, r, p.dead ? "#6b7280" : mine ? "#38d977" : "#4aa3ff", p.facing);
    if (mine && !p.dead) {
      ctx.strokeStyle = "rgba(246,196,83,0.8)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + r * 0.7, r * 1.05, r * 0.45, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    if (p.dead) return;
    const extra = (p.max_mana > 0 ? 5 : 0) + (p.max_es > 0 ? 6 : 0);
    this.bars(p.x, p.y - r - 8, 34, p.hp, p.max_hp, p.es, p.max_es, p.mana, p.max_mana);
    this.castBar(p.x, p.y + r + 4, 34, p.casting);
    ctx.font = "bold 11px 'Comic Sans MS', sans-serif";
    ctx.textAlign = "center";
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.strokeText(p.name, p.x, p.y - r - 14 - extra);
    ctx.fillStyle = mine ? "#f6c453" : "#f3ead8";
    ctx.fillText(p.name, p.x, p.y - r - 14 - extra);
  }

  private fallbackCircle(x: number, y: number, r: number, color: string, facing: number): void {
    const ctx = this.ctx;
    ctx.fillStyle = color;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "#fff";
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(facing) * (r + 4), y + Math.sin(facing) * (r + 4));
    ctx.stroke();
  }

  private bar(x: number, y: number, w: number, h: number, frac: number, color: string): void {
    const ctx = this.ctx;
    ctx.fillStyle = INK;
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = "#3a322d";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
  }

  private bars(cx: number, top: number, w: number, hp: number, maxHp: number, es: number, maxEs: number, mana: number, maxMana: number): void {
    const bx = cx - w / 2;
    let by = top;
    if (maxMana > 0) {
      this.bar(bx, by, w, 3, mana / maxMana, "#3b82f6");
      by -= 5;
    }
    if (maxHp > 0) {
      this.bar(bx, by, w, 4, hp / maxHp, "#e2453c");
      by -= 6;
    }
    if (maxEs > 0) this.bar(bx, by, w, 3, es / maxEs, "#06b6d4");
  }

  private castBar(cx: number, y: number, w: number, casting: CastingSnapshot | null): void {
    if (!casting) return;
    this.bar(cx - w / 2, y, w, 4, casting.progress, "#facc15");
  }
}
