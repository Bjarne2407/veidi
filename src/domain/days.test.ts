import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { addDaysKey, dayKey, dayNumber, daysBetween } from "@/domain/days";

// Instants are written in UTC so each case is unambiguous. Tallinn is UTC+2
// in winter (EET) and UTC+3 in summer (EEST).
const utc = (iso: string): number => Date.parse(`${iso}Z`);

// days.ts reads the runtime's local zone; Node picks up a TZ change at runtime.
beforeAll(() => {
  vi.stubEnv("TZ", "Europe/Tallinn");
});
afterAll(() => {
  vi.unstubAllEnvs();
});

describe("dayKey in Europe/Tallinn", () => {
  it("counts 01:30 as the previous day", () => {
    expect(dayKey(utc("2026-01-14T23:30:00"))).toBe("2026-01-14"); // 01:30 EET on the 15th
  });

  it("starts the new day at 04:00 local", () => {
    expect(dayKey(utc("2026-01-15T01:59:59"))).toBe("2026-01-14"); // 03:59:59 EET
    expect(dayKey(utc("2026-01-15T02:00:00"))).toBe("2026-01-15"); // 04:00 EET
    expect(dayKey(utc("2026-07-15T01:00:00"))).toBe("2026-07-15"); // 04:00 EEST
  });

  it("rolls back across a month edge", () => {
    expect(dayKey(utc("2026-02-28T23:30:00"))).toBe("2026-02-28"); // 01:30 on 1 March
    expect(dayKey(utc("2028-02-29T23:30:00"))).toBe("2028-02-29"); // leap year
  });

  it("rolls back across a year edge", () => {
    expect(dayKey(utc("2026-12-31T23:30:00"))).toBe("2026-12-31"); // 01:30 on 1 Jan 2027
    expect(dayKey(utc("2027-01-01T02:00:00"))).toBe("2027-01-01"); // 04:00 on 1 Jan 2027
  });

  // Behaviour kept from the old app: the rollover subtracts 4 real hours, so
  // on a DST day the boundary moves by the hour the clock jumped.
  it("starts spring-forward day (29 March 2026) at 05:00 EEST", () => {
    expect(dayKey(utc("2026-03-29T01:30:00"))).toBe("2026-03-28"); // 04:30 EEST
    expect(dayKey(utc("2026-03-29T02:00:00"))).toBe("2026-03-29"); // 05:00 EEST
    expect(dayKey(utc("2026-03-30T01:00:00"))).toBe("2026-03-30"); // 04:00 EEST the day after
  });

  it("starts fall-back day (25 October 2026) at the second 03:00, in EET", () => {
    expect(dayKey(utc("2026-10-25T00:30:00"))).toBe("2026-10-24"); // first 03:30, EEST
    expect(dayKey(utc("2026-10-25T01:00:00"))).toBe("2026-10-25"); // second 03:00, EET
    expect(dayKey(utc("2026-10-26T02:00:00"))).toBe("2026-10-26"); // 04:00 EET the day after
  });
});

describe("daysBetween", () => {
  it("is 0 within one rollover day, even past midnight", () => {
    expect(daysBetween(utc("2026-01-14T10:00:00"), utc("2026-01-14T23:30:00"))).toBe(0);
  });

  it("counts calendar days, not 24-hour spans", () => {
    expect(daysBetween(utc("2026-01-14T21:00:00"), utc("2026-01-15T02:00:00"))).toBe(1);
  });

  it("is negative when the second time is earlier", () => {
    expect(daysBetween(utc("2026-01-20T10:00:00"), utc("2026-01-15T10:00:00"))).toBe(-5);
  });

  it("counts across month and year edges", () => {
    expect(daysBetween(utc("2026-02-27T10:00:00"), utc("2026-03-01T10:00:00"))).toBe(2);
    expect(daysBetween(utc("2026-12-31T10:00:00"), utc("2027-01-01T10:00:00"))).toBe(1);
  });

  it("counts the 23 and 25 hour DST days as one day each", () => {
    expect(daysBetween(utc("2026-03-28T10:00:00"), utc("2026-03-29T09:00:00"))).toBe(1);
    expect(daysBetween(utc("2026-03-28T10:00:00"), utc("2026-04-04T09:00:00"))).toBe(7);
    expect(daysBetween(utc("2026-10-24T09:00:00"), utc("2026-10-25T10:00:00"))).toBe(1);
    expect(daysBetween(utc("2026-10-24T09:00:00"), utc("2026-10-31T10:00:00"))).toBe(7);
  });
});

describe("dayNumber", () => {
  it("counts days since 1970-01-01, one per key", () => {
    expect(dayNumber("1970-01-01")).toBe(0);
    expect(dayNumber("2026-01-15")).toBe(Date.UTC(2026, 0, 15) / 86_400_000);
    expect(dayNumber("2027-01-01") - dayNumber("2026-12-31")).toBe(1);
  });
});

describe("addDaysKey", () => {
  it("adds and subtracts within a month", () => {
    expect(addDaysKey("2026-01-15", 3)).toBe("2026-01-18");
    expect(addDaysKey("2026-01-15", 0)).toBe("2026-01-15");
    expect(addDaysKey("2026-01-15", -3)).toBe("2026-01-12");
  });

  it("crosses month and year edges", () => {
    expect(addDaysKey("2026-01-31", 1)).toBe("2026-02-01");
    expect(addDaysKey("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDaysKey("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDaysKey("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDaysKey("2027-01-01", -1)).toBe("2026-12-31");
  });

  it("ignores DST, since keys are plain dates", () => {
    expect(addDaysKey("2026-03-28", 1)).toBe("2026-03-29");
    expect(addDaysKey("2026-10-24", 2)).toBe("2026-10-26");
  });
});
