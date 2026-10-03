import { describe, expect, it } from "vitest";

import { hourLevel } from "./hour-level";

describe("hourLevel", () => {
  it.each([
    [0, 0],
    [1, 1],
    [2, 1],
    [3, 2],
    [4, 2],
    [5, 3],
    [6, 3],
    [7, 4],
    [8, 4],
  ])("puts %i of 8 at level %i", (count, level) => {
    expect(hourLevel(count, 8)).toBe(level);
  });

  it("stays at 0 when nothing happened at all", () => {
    expect(hourLevel(0, 0)).toBe(0);
  });
});
