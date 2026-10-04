import { describe, expect, it } from "vitest";

import { formatCount } from "./format-count";

describe("formatCount", () => {
  it("groups thousands with a comma", () => {
    expect(formatCount(8647)).toBe("8,647");
    expect(formatCount(1204)).toBe("1,204");
    expect(formatCount(1234567)).toBe("1,234,567");
  });
  it("leaves small numbers alone", () => {
    expect(formatCount(0)).toBe("0");
    expect(formatCount(999)).toBe("999");
  });
});
