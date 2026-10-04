import { describe, expect, it } from "vitest";

import { dueCopy, reviewLabel, testOfferedCopy, testTriedCopy } from "./home-copy";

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

describe("testTriedCopy", () => {
  it("says the test is back tomorrow, then the review line", () => {
    expect(testTriedCopy(1, 12)).toBe("Unit 1 test again tomorrow. 12 reviews are ready.");
    expect(testTriedCopy(2, 1)).toBe("Unit 2 test again tomorrow. 1 review is ready.");
  });
  it("closes with all done when no review is due", () => {
    expect(testTriedCopy(1, 0)).toBe("Unit 1 test again tomorrow. All done for today.");
  });
});

describe("testOfferedCopy", () => {
  it("names the learned unit and the one the test opens, whatever is due", () => {
    const line = "Welcome back. Unit 1 is learned: pass its test to open unit 2.";
    expect(testOfferedCopy(1, true, 12)).toBe(line);
    expect(testOfferedCopy(1, true, 0)).toBe(line);
  });
  it("falls back to the due line for the last unit", () => {
    expect(testOfferedCopy(4, false, 12)).toBe("Welcome back. 12 reviews are ready.");
  });
});
