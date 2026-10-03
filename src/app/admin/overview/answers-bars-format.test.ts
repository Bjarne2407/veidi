import { describe, expect, it } from "vitest";

import { formatDay, tooltipLabel } from "./answers-bars";

describe("formatDay", () => {
  it("reads a September day as '30 Sep', day first", () => {
    expect(formatDay("2026-09-30")).toBe("30 Sep");
  });

  it("reads a single digit day without a zero", () => {
    expect(formatDay("2026-10-05")).toBe("5 Oct");
  });
});

describe("tooltipLabel", () => {
  it("titles the tooltip with the day, '30 Sep'", () => {
    expect(tooltipLabel("2026-09-30")).toBe("30 Sep");
  });

  it("gives an empty title for a value that is not a day string", () => {
    expect(tooltipLabel(5)).toBe("");
  });
});
