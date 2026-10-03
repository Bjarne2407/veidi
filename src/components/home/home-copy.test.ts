import { describe, expect, it } from "vitest";

import { dueCopy, reviewLabel } from "./home-copy";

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
  it("says all done for today when nothing is waiting", () => {
    expect(dueCopy(0, false)).toBe("All done for today.");
  });
});

describe("reviewLabel", () => {
  it("counts the phrases, singular for one", () => {
    expect(reviewLabel(1)).toBe("Review 1 phrase");
    expect(reviewLabel(2)).toBe("Review 2 phrases");
    expect(reviewLabel(12)).toBe("Review 12 phrases");
  });
});
