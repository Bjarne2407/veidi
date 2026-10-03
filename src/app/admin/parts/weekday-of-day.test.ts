import { describe, expect, it } from "vitest";

import { weekdayOfDay } from "./weekday-of-day";

describe("weekdayOfDay", () => {
  it("names the weekday of a known date", () => {
    expect(weekdayOfDay("2026-10-30")).toBe("Friday");
    expect(weekdayOfDay("2026-10-31")).toBe("Saturday");
  });
});
