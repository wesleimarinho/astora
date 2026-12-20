import type { MapInfo } from "../net/protocol";

export const INK = "#0b0908";

function hash(a: number, b: number): number {
  let h = (a * 374761393 + b * 668265263) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function wobblyRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number): void {
  const j = (n: number) => (hash(seed, n) - 0.5) * 2.2;
  c.beginPath();
  c.moveTo(x + j(1), y + j(2));
  c.lineTo(x + w + j(3), y + j(4));
  c.lineTo(x + w + j(5), y + h + j(6));
  c.lineTo(x + j(7), y + h + j(8));
  c.closePath();
}

/** Pré-renderiza o mapa inteiro num canvas (estilo traço à mão). */
export function renderMapToCanvas(map: MapInfo): HTMLCanvasElement {
  const ts = map.tile_size;
  const cv = document.createElement("canvas");
  cv.width = Math.ceil(map.width * ts);
  cv.height = Math.ceil(map.height * ts);
  const c = cv.getContext("2d")!;
  c.fillStyle = "#2b2623";
  c.fillRect(0, 0, cv.width, cv.height);
  c.lineJoin = "round";

  for (let row = 0; row < map.height; row++) {
    const line = map.rows[row] ?? "";
    for (let col = 0; col < map.width; col++) {
      const ch = line[col] ?? "#";
      const x = col * ts;
      const y = row * ts;
      const seed = row * 1000 + col;
      if (ch === "#") {
        c.fillStyle = "#171412";
        c.fillRect(x, y, ts, ts);
        c.fillStyle = "#3a322d";
        wobblyRect(c, x + 1, y + 1, ts - 2, ts - 2, seed);
        c.fill();
        c.strokeStyle = INK;
        c.lineWidth = 2;
        c.stroke();
        c.strokeStyle = "rgba(245,220,176,0.08)";
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(x + 4, y + 8 + hash(seed, 9) * 6);
        c.lineTo(x + ts - 6, y + 8 + hash(seed, 10) * 6);
        c.stroke();
        continue;
      }
      if (ch === "~") {
        c.fillStyle = "#14100e";
        c.fillRect(x, y, ts, ts);
        c.strokeStyle = "#0b0908";
        c.lineWidth = 2;
        c.strokeRect(x + 1, y + 1, ts - 2, ts - 2);
        c.strokeStyle = "rgba(77,171,247,0.25)";
        c.lineWidth = 1.5;
        for (let k = 0; k < 2; k++) {
          const yy = y + 10 + k * 12;
          c.beginPath();
          c.moveTo(x + 4, yy);
          c.quadraticCurveTo(x + ts / 2, yy - 4, x + ts - 4, yy);
          c.stroke();
        }
        continue;
      }
      // chão (., P, G, B, o)
      c.fillStyle = (row + col) % 2 === 0 ? "#4a403a" : "#463c36";
      c.fillRect(x, y, ts, ts);
      c.strokeStyle = "rgba(11,9,8,0.35)";
      c.lineWidth = 1;
      wobblyRect(c, x + 0.5, y + 0.5, ts - 1, ts - 1, seed + 77);
      c.stroke();
      if (hash(seed, 5) > 0.82) {
        c.fillStyle = "rgba(11,9,8,0.25)";
        c.fillRect(x + hash(seed, 6) * (ts - 6), y + hash(seed, 7) * (ts - 6), 3, 2);
      }
      if (ch === "o") {
        c.fillStyle = "#8a6f58";
        c.beginPath();
        c.ellipse(x + ts / 2, y + ts / 2 + 2, ts * 0.38, ts * 0.3, 0, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = INK;
        c.lineWidth = 2.5;
        c.stroke();
        c.fillStyle = "rgba(255,255,255,0.15)";
        c.beginPath();
        c.ellipse(x + ts / 2 - 4, y + ts / 2 - 2, 5, 3, -0.4, 0, Math.PI * 2);
        c.fill();
      }
    }
  }
  return cv;
}
