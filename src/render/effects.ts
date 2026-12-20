import type { PlayerSnapshot, EnemySnapshot, SnapshotEvent } from "../net/protocol";

type Effect =
  | { kind: "melee"; x: number; y: number; dir: number; range: number; arc: number; start: number; end: number }
  | { kind: "area"; x: number; y: number; radius: number; start: number; end: number }
  | { kind: "ring"; x: number; y: number; color: string; maxR: number; start: number; end: number }
  | { kind: "number"; x: number; y: number; text: string; crit: boolean; start: number; end: number };

/**
 * Efeitos visuais disparados pelos eventos dos snapshots.
 * `delayMs` compensa o atraso de interpolação, para o efeito aparecer junto com a entidade.
 */
export class Effects {
  private list: Effect[] = [];
  /** Posição conhecida de cada entidade (id -> x,y) do último snapshot. */
  private lastPos = new Map<number, { x: number; y: number }>();

  constructor(private delayMs = 100) {}

  ingest(
    players: PlayerSnapshot[],
    enemies: EnemySnapshot[],
    events: SnapshotEvent[],
    recvTime: number,
  ): void {
    for (const p of players) this.lastPos.set(p.id, { x: p.x, y: p.y });
    for (const e of enemies) this.lastPos.set(e.id, { x: e.x, y: e.y });
    const t0 = recvTime + this.delayMs;
    for (const ev of events) {
      switch (ev.type) {
        case "melee":
          this.list.push({ kind: "melee", x: ev.x, y: ev.y, dir: ev.dir, range: ev.range, arc: ev.arc, start: t0, end: t0 + 160 });
          break;
        case "area":
          this.list.push({ kind: "area", x: ev.x, y: ev.y, radius: ev.radius, start: t0, end: t0 + 240 });
          break;
        case "hit": {
          const pos = this.lastPos.get(ev.target);
          if (!pos) break;
          this.list.push({
            kind: "number",
            x: pos.x + (Math.random() - 0.5) * 14,
            y: pos.y - 18,
            text: String(Math.ceil(ev.amount)),
            crit: ev.crit,
            start: t0,
            end: t0 + (ev.crit ? 900 : 700),
          });
          break;
        }
        case "death": {
          const pos = this.lastPos.get(ev.target);
          if (pos) this.list.push({ kind: "ring", x: pos.x, y: pos.y, color: "200,60,50", maxR: 30, start: t0, end: t0 + 420 });
          break;
        }
        case "respawn": {
          const pos = this.lastPos.get(ev.target);
          if (pos) this.list.push({ kind: "ring", x: pos.x, y: pos.y, color: "120,230,150", maxR: 34, start: t0, end: t0 + 500 });
          break;
        }
      }
    }
  }

  clear(): void {
    this.list = [];
    this.lastPos.clear();
  }

  draw(ctx: CanvasRenderingContext2D, now: number): void {
    this.list = this.list.filter((e) => now < e.end);
    for (const ef of this.list) {
      if (now < ef.start) continue;
      const t = (now - ef.start) / (ef.end - ef.start);
      switch (ef.kind) {
        case "melee":
          ctx.fillStyle = `rgba(255,235,130,${0.45 * (1 - t)})`;
          ctx.strokeStyle = `rgba(11,9,8,${0.7 * (1 - t)})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(ef.x, ef.y);
          ctx.arc(ef.x, ef.y, ef.range, ef.dir - ef.arc / 2, ef.dir + ef.arc / 2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          break;
        case "area":
          ctx.fillStyle = `rgba(249,115,22,${0.5 * (1 - t)})`;
          ctx.strokeStyle = `rgba(253,224,71,${0.9 * (1 - t)})`;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(ef.x, ef.y, ef.radius * (0.6 + 0.4 * Math.min(1, t * 3)), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          break;
        case "ring":
          ctx.strokeStyle = `rgba(${ef.color},${1 - t})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(ef.x, ef.y, ef.maxR * t, 0, Math.PI * 2);
          ctx.stroke();
          break;
        case "number": {
          ctx.globalAlpha = 1 - t * t;
          ctx.font = ef.crit ? "bold 20px 'Comic Sans MS', sans-serif" : "bold 14px 'Comic Sans MS', sans-serif";
          ctx.textAlign = "center";
          ctx.lineWidth = 3;
          ctx.strokeStyle = "#0b0908";
          const txt = ef.crit ? `${ef.text}!` : ef.text;
          const yy = ef.y - t * 28;
          ctx.strokeText(txt, ef.x, yy);
          ctx.fillStyle = ef.crit ? "#facc15" : "#f8fafc";
          ctx.fillText(txt, ef.x, yy);
          ctx.globalAlpha = 1;
          break;
        }
      }
    }
  }
}
