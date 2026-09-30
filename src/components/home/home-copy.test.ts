import { describe, expect, it } from "vitest";

import { dueCopy, startLabel } from "./home-copy";

describe("dueCopy", () => {
  it("names reviews and the new lesson", () => {
    expect(dueCopy(12, true)).toBe("Welcome back. 12 reviews and a new lesson are ready.");
  });
  it("uses the singular for one review", () => {
    expect(dueCopy(1, true)).toBe("Welcome back. 1 review and a new lesson are ready.");
    expect(dueCopy(1, false)).toBe("Welcome back. 1 review is ready.");
  });
  it("leaves out the lesson when there is none", () => {
    expect(dueCopy(12, false)).toBe("Welcome back. 12 reviews are ready.");
  });
  it("leaves out reviews when none are due", () => {
    expect(dueCopy(0, true)).toBe("Welcome back. A new lesson is ready.");
  });
  it("says only welcome back when nothing is waiting", () => {
    expect(dueCopy(0, false)).toBe("Welcome back.");
  });
});

describe("startLabel", () => {
  it("follows the minutes and stays plain for open", () => {
    expect(startLabel(5)).toBe("Start 5 minutes");
    expect(startLabel(10)).toBe("Start 10 minutes");
    expect(startLabel(15)).toBe("Start 15 minutes");
    expect(startLabel("open")).toBe("Start");
  });
});
