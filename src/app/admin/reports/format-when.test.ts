import { describe, expect, it } from "vitest";

import { formatDay, formatWhen } from "./format-when";

const NOW = Date.parse("2026-10-27T10:00:00.000Z");

describe("formatWhen", () => {
  it("says Today with the time of day in the given zone", () => {
    expect(formatWhen("2026-10-27T10:41:00.000Z", NOW, "Europe/Tallinn")).toBe("Today, 12:41");
  });

  it("says Yesterday for the calendar day before, even a few hours ago", () => {
    expect(formatWhen("2026-10-26T19:07:00.000Z", NOW, "Europe/Tallinn")).toBe("Yesterday, 21:07");
    expect(formatWhen("2026-10-26T22:30:00.000Z", NOW, "Europe/Tallinn")).toBe("Today, 00:30");
  });

  it("gives the day and month from two days back", () => {
    expect(formatWhen("2026-10-24T16:30:00.000Z", NOW, "Europe/Tallinn")).toBe("24 Oct, 19:30");
    expect(formatWhen("2026-09-03T05:05:00.000Z", NOW, "UTC")).toBe("3 Sep, 05:05");
  });

  it("reads the same moment differently in another zone", () => {
    expect(formatWhen("2026-10-27T09:41:00.000Z", NOW, "America/New_York")).toBe("Today, 05:41");
  });

  it("writes midnight as 00:00", () => {
    expect(formatWhen("2026-10-27T00:00:00.000Z", NOW, "UTC")).toBe("Today, 00:00");
  });
});

describe("formatDay", () => {
  it("gives the day and month in the given zone", () => {
    expect(formatDay("2026-10-27T22:30:00.000Z", "Europe/Tallinn")).toBe("28 Oct");
    expect(formatDay("2026-10-27T22:30:00.000Z", "UTC")).toBe("27 Oct");
  });
});
