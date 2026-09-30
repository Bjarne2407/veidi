import { describe, expect, it } from "vitest";

import { COUNT_UP_MS, countAt, easeOutCubic } from "./use-count-up";

describe("easeOutCubic", () => {
  it("is 0 at 0 and 1 at 1", () => {
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(1)).toBe(1);
  });

  it("never decreases", () => {
    let prev = -1;
    for (let i = 0; i <= 100; i++) {
      const v = easeOutCubic(i / 100);
      expect(v).toBeGreaterThanOrEqual(prev);
      prev = v;
    }
  });

  it("is ahead of linear at the midpoint", () => {
    expect(easeOutCubic(0.5)).toBeGreaterThan(0.5);
  });
});

describe("countAt", () => {
  it("starts at 0, ends at the target and stays there", () => {
    expect(countAt(18, 0)).toBe(0);
    expect(countAt(18, COUNT_UP_MS)).toBe(18);
    expect(countAt(18, COUNT_UP_MS * 3)).toBe(18);
  });
});
