import { describe, expect, it } from "vitest";

import { formatLoadedAt } from "./format-loaded-at";

describe("formatLoadedAt", () => {
  it("writes weekday, day, month and 24 hour time in the given zone", () => {
    const d = new Date("2026-10-30T12:32:00Z");
    expect(formatLoadedAt(d, "Europe/Tallinn")).toBe("Friday 30 October, 14:32");
  });

  it("has no year, whatever the year", () => {
    const d = new Date("2031-01-05T07:05:00Z");
    expect(formatLoadedAt(d, "UTC")).toBe("Sunday 5 January, 07:05");
  });
});
