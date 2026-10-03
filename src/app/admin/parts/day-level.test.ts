import { describe, expect, it } from "vitest";

import { dayLevel } from "./day-level";

describe("dayLevel", () => {
  it.each([
    [0, 0],
    [1, 1],
    [3, 1],
    [4, 2],
    [7, 2],
    [8, 3],
    [14, 3],
    [15, 4],
    [90, 4],
  ])("puts %i minutes at level %i", (minutes, level) => {
    expect(dayLevel(minutes)).toBe(level);
  });
});
