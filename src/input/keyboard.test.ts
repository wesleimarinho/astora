import { describe, expect, it } from "vitest";
import { keysToDir } from "./keyboard";

const S = (...k: string[]) => new Set(k);

describe("keysToDir", () => {
  it("sem teclas = null", () => expect(keysToDir(S())).toBeNull());
  it("D = 0 (leste)", () => expect(keysToDir(S("KeyD"))).toBe(0));
  it("S = pi/2 (baixo, y para baixo)", () => expect(keysToDir(S("KeyS"))).toBeCloseTo(Math.PI / 2));
  it("W = -pi/2", () => expect(keysToDir(S("KeyW"))).toBeCloseTo(-Math.PI / 2));
  it("A = pi", () => expect(Math.abs(keysToDir(S("KeyA"))!)).toBeCloseTo(Math.PI));
  it("W+D = -pi/4", () => expect(keysToDir(S("KeyW", "KeyD"))).toBeCloseTo(-Math.PI / 4));
  it("S+A = 3pi/4", () => expect(keysToDir(S("KeyS", "KeyA"))).toBeCloseTo((3 * Math.PI) / 4));
  it("direções opostas se anulam", () => expect(keysToDir(S("KeyA", "KeyD"))).toBeNull());
  it("setas funcionam", () => expect(keysToDir(S("ArrowRight", "ArrowDown"))).toBeCloseTo(Math.PI / 4));
});
