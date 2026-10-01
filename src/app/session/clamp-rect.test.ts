import { describe, expect, it } from "vitest";

import { clampRect } from "./clamp-rect";

const VIEWPORT = { width: 375, height: 800 };
const SIZE = { width: 34, height: 34 };

describe("clampRect", () => {
  it("keeps a rect that is inside the viewport as it is", () => {
    const rect = { left: 273, top: 13, ...SIZE };
    expect(clampRect(rect, VIEWPORT)).toEqual(rect);
  });

  it("starts a bud scrolled above the viewport from the top edge", () => {
    expect(clampRect({ left: 273, top: -2426, ...SIZE }, VIEWPORT)).toEqual({
      left: 273,
      top: 0,
      ...SIZE,
    });
  });

  it("pulls a bud below or right of the viewport back in", () => {
    expect(clampRect({ left: 900, top: 3000, ...SIZE }, VIEWPORT)).toEqual({
      left: 341,
      top: 766,
      ...SIZE,
    });
  });
});
