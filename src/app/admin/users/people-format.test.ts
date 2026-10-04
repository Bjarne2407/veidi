import { describe, expect, it } from "vitest";

import { formatDay, formatJoined, formatLastActive } from "./people-format";

const NOW = new Date("2026-10-03T09:00:00.000Z");

describe("formatJoined", () => {
  it("leaves the year out for this year", () => {
    expect(formatJoined("2026-10-01T10:00:00.000Z", NOW)).toBe("1 Oct");
  });

  it("adds the year for another year", () => {
    expect(formatJoined("2025-12-24T10:00:00.000Z", NOW)).toBe("24 Dec 2025");
  });
});

describe("formatDay", () => {
  it("writes an app day as day and month", () => {
    expect(formatDay("2026-10-01")).toBe("1 Oct");
  });
});

describe("formatLastActive", () => {
  it.each([
    [0, "Today"],
    [1, "Yesterday"],
    [2, "2 days ago"],
    [17, "17 days ago"],
    [null, "Never"],
  ])("says %s as %s", (days, text) => {
    expect(formatLastActive(days)).toBe(text);
  });
});
