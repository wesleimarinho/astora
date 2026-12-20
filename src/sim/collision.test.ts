import { describe, expect, it } from "vitest";
import { CollisionMap, moveAndCollide } from "./collision";

function mk(rows: string[]): CollisionMap {
  return new CollisionMap({ width: rows[0]!.length, height: rows.length, tile_size: 32, rows });
}
const R = 18;
const DT = 0.04;

describe("moveAndCollide", () => {
  const open = ["##########", "#........#", "#........#", "#........#", "##########"];

  it("movimento livre: 235 px/s por um tick = 9.4 px", () => {
    const m = mk(open);
    const p = moveAndCollide({ x: 100, y: 64 }, 235, 0, DT, R, m);
    expect(p.x).toBeCloseTo(109.4, 5);
    expect(p.y).toBeCloseTo(64, 5);
  });

  it("para na parede: x = left - radius", () => {
    const m = mk(["....#...", "....#...", "....#...", "....#..."]);
    let p = { x: 100, y: 48 };
    for (let i = 0; i < 20; i++) p = moveAndCollide(p, 235, 0, DT, R, m);
    expect(p.x).toBeCloseTo(4 * 32 - R, 4);
  });

  it("desliza na parede mantendo a componente paralela", () => {
    const m = mk(["....#...", "....#...", "....#...", "....#...", "........"]);
    let p = { x: 100, y: 40 };
    for (let i = 0; i < 5; i++) p = moveAndCollide(p, 235 * Math.SQRT1_2, 235 * Math.SQRT1_2, DT, R, m);
    expect(p.x).toBeLessThanOrEqual(4 * 32 - R + 1e-3);
    expect(p.y).toBeGreaterThan(40 + 5 * 9.4 * Math.SQRT1_2 - 0.01);
  });

  it("não atravessa parede de 1 tile em alta velocidade", () => {
    const m = mk(["....#...", "....#...", "....#...", "....#..."]);
    const p = moveAndCollide({ x: 100, y: 48 }, 5000, 0, DT, R, m);
    expect(p.x).toBeLessThan(4 * 32);
  });

  it("fora do mapa conta como parede", () => {
    const m = mk(["....", "....", "...."]);
    let p = { x: 40, y: 48 };
    for (let i = 0; i < 30; i++) p = moveAndCollide(p, -235, 0, DT, R, m);
    expect(p.x).toBeCloseTo(R, 4);
  });
});
