import { describe, expect, it } from "vitest";
import { pickEnemyAnim, pickPlayerAnim } from "./sprites";

describe("pickEnemyAnim", () => {
  it("leste/sul/oeste/norte", () => {
    expect(pickEnemyAnim(0, true, false).name).toBe("move_e");
    expect(pickEnemyAnim(Math.PI / 2, true, false).name).toBe("move_s");
    expect(pickEnemyAnim(Math.PI, true, false).name).toBe("move_w");
    expect(pickEnemyAnim(-Math.PI / 2, true, false).name).toBe("move_n");
    expect(pickEnemyAnim(-Math.PI / 4, true, false).name).toBe("move_ne");
  });
  it("parado/ataque", () => {
    expect(pickEnemyAnim(0, false, false).name).toBe("idle");
    expect(pickEnemyAnim(0, true, true).name).toBe("attack");
  });
});

describe("pickPlayerAnim", () => {
  it("andar para esquerda espelha", () => {
    expect(pickPlayerAnim(Math.PI, true, null)).toEqual({ name: "walk_side", flip: true });
  });
  it("skills", () => {
    expect(pickPlayerAnim(0, false, 1).name).toBe("punch");
    expect(pickPlayerAnim(0, false, 2).name).toBe("slingshot");
  });
});
