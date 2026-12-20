interface AnimSpec {
  row: number;
  frames: number;
  fps?: number;
}
interface SheetSpec {
  file: string;
  frameWidth: number;
  frameHeight: number;
  cols: number;
  animations: Record<string, AnimSpec>;
}

export class SpriteBank {
  private manifest: Record<string, SheetSpec> = {};
  private images = new Map<string, HTMLImageElement>();

  async load(): Promise<void> {
    try {
      const res = await fetch("/sprites/manifest.json");
      if (!res.ok) return;
      const text = (await res.text()).replace(/^\uFEFF/, "");
      this.manifest = JSON.parse(text) as Record<string, SheetSpec>;
      await Promise.all(
        Object.entries(this.manifest).map(
          ([id, spec]) =>
            new Promise<void>((resolve) => {
              const img = new Image();
              img.onload = () => {
                this.images.set(id, img);
                resolve();
              };
              img.onerror = () => resolve();
              img.src = "/" + spec.file.replace(/^\//, "");
            }),
        ),
      );
    } catch {
      /* sem sprites: usa fallback */
    }
  }

  has(id: string): boolean {
    return this.images.has(id) && id in this.manifest;
  }

  /** Desenha centrado em (x, y). Retorna false se o sprite não existe. */
  draw(
    ctx: CanvasRenderingContext2D,
    id: string,
    anim: string,
    timeSec: number,
    x: number,
    y: number,
    size: number,
    flipX = false,
    flash = false,
  ): boolean {
    const spec = this.manifest[id];
    const img = this.images.get(id);
    if (!spec || !img) return false;
    const a = spec.animations[anim] ?? Object.values(spec.animations)[0];
    if (!a) return false;
    const frame = Math.floor(timeSec * (a.fps ?? 8)) % a.frames;
    ctx.save();
    ctx.translate(x, y);
    if (flipX) ctx.scale(-1, 1);
    if (flash) ctx.filter = "brightness(2.2) contrast(1.2)";
    ctx.drawImage(
      img,
      frame * spec.frameWidth,
      a.row * spec.frameHeight,
      spec.frameWidth,
      spec.frameHeight,
      -size / 2,
      -size / 2,
      size,
      size,
    );
    ctx.restore();
    return true;
  }
}

export interface AnimPick {
  name: string;
  flip: boolean;
}

const DIR8 = ["e", "se", "s", "sw", "w", "nw", "n", "ne"] as const;

/** Escolhe a animação do jogador a partir de facing (y para baixo), movimento e skill. */
export function pickPlayerAnim(facing: number, moving: boolean, skillId: number | null): AnimPick {
  const flip = Math.cos(facing) < 0;
  if (skillId === 1) return { name: "punch", flip };
  if (skillId === 2) return { name: "slingshot", flip };
  if (!moving) return { name: "idle", flip };
  const s = Math.sin(facing);
  if (s > 0.7) return { name: "walk_down", flip: false };
  if (s < -0.7) return { name: "walk_up", flip: false };
  return { name: "walk_side", flip };
}

export function pickEnemyAnim(facing: number, moving: boolean, attacking: boolean): AnimPick {
  if (attacking) return { name: "attack", flip: false };
  if (!moving) return { name: "idle", flip: false };
  const idx = ((Math.round(facing / (Math.PI / 4)) % 8) + 8) % 8;
  return { name: `move_${DIR8[idx]}`, flip: false };
}

export const SPRITE_FOR_KIND: Record<string, { id: string; size: number }> = {
  player: { id: "player", size: 60 },
  grunt: { id: "rat", size: 46 },
  bat: { id: "bat", size: 42 },
  slime: { id: "slime", size: 46 },
};
