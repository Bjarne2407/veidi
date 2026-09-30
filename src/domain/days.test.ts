import { afterEach, describe, expect, it, vi } from "vitest";

import { addDaysKey, dayKey, dayNumber, daysBetween } from "@/domain/days";

// Instants are written in UTC so each case is unambiguous. Offsets are minutes
// east of UTC, as stored on events: Tallinn is 120 in winter (EET) and 180 in
// summer (EEST), Berlin 60 (CET) and 120 (CEST).
const utc = (iso: string): number => Date.parse(`${iso}Z`);
const EET = 120;
const EEST = 180;
const CET = 60;

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("dayKey in Tallinn", () => {
  it("counts 01:30 as the previous day", () => {
    expect(dayKey(utc("2026-01-14T23:30:00"), EET)).toBe("2026-01-14"); // 01:30 EET on the 15th
  });

  it("starts the new day at 04:00 local", () => {
    expect(dayKey(utc("2026-01-15T01:59:59"), EET)).toBe("2026-01-14"); // 03:59:59 EET
    expect(dayKey(utc("2026-01-15T02:00:00"), EET)).toBe("2026-01-15"); // 04:00 EET
    expect(dayKey(utc("2026-07-15T00:59:59"), EEST)).toBe("2026-07-14"); // 03:59:59 EEST
    expect(dayKey(utc("2026-07-15T01:00:00"), EEST)).toBe("2026-07-15"); // 04:00 EEST
  });

  it("rolls back across a month edge", () => {
    expect(dayKey(utc("2026-02-28T23:30:00"), EET)).toBe("2026-02-28"); // 01:30 on 1 March
    expect(dayKey(utc("2028-02-29T23:30:00"), EET)).toBe("2028-02-29"); // leap year
  });

  it("rolls back across a year edge", () => {
    expect(dayKey(utc("2026-12-31T23:30:00"), EET)).toBe("2026-12-31"); // 01:30 on 1 Jan 2027
    expect(dayKey(utc("2027-01-01T02:00:00"), EET)).toBe("2027-01-01"); // 04:00 on 1 Jan 2027
  });

  // Each event carries the offset its device had, so the day starts at 04:00
  // on the clock either side of a DST switch.
  it("starts spring-forward day (29 March 2026) at 04:00 EEST", () => {
    expect(dayKey(utc("2026-03-29T00:30:00"), EET)).toBe("2026-03-28"); // 02:30 EET
    expect(dayKey(utc("2026-03-29T00:59:59"), EEST)).toBe("2026-03-28"); // 03:59:59 EEST
    expect(dayKey(utc("2026-03-29T01:00:00"), EEST)).toBe("2026-03-29"); // 04:00 EEST
  });

  it("starts fall-back day (25 October 2026) at 04:00 EET", () => {
    expect(dayKey(utc("2026-10-25T00:30:00"), EEST)).toBe("2026-10-24"); // first 03:30, EEST
    expect(dayKey(utc("2026-10-25T01:30:00"), EET)).toBe("2026-10-24"); // second 03:30, EET
    expect(dayKey(utc("2026-10-25T02:00:00"), EET)).toBe("2026-10-25"); // 04:00 EET
  });

  it("does not depend on the runtime's time zone", () => {
    const at = utc("2026-01-15T01:30:00"); // 03:30 EET
    for (const zone of ["Europe/Tallinn", "America/Los_Angeles", "Asia/Tokyo", "UTC"]) {
      vi.stubEnv("TZ", zone);
      expect(dayKey(at, EET)).toBe("2026-01-14");
    }
  });
});

describe("dayKey at other offsets", () => {
  it("gives Tallinn and Berlin different days for the same instant near 4 am", () => {
    const at = utc("2026-01-15T02:30:00"); // 04:30 in Tallinn, 03:30 in Berlin
    expect(dayKey(at, EET)).toBe("2026-01-15");
    expect(dayKey(at, CET)).toBe("2026-01-14");
  });

  it("handles offsets west of UTC and the ends of the range", () => {
    expect(dayKey(utc("2026-01-15T08:59:59"), -300)).toBe("2026-01-14"); // 03:59:59 in New York
    expect(dayKey(utc("2026-01-15T09:00:00"), -300)).toBe("2026-01-15"); // 04:00 in New York
    expect(dayKey(utc("2026-01-15T16:00:00"), -720)).toBe("2026-01-15"); // 04:00 at UTC-12
    expect(dayKey(utc("2026-01-14T14:00:00"), 840)).toBe("2026-01-15"); // 04:00 at UTC+14
  });

  it("handles offsets that are not whole hours", () => {
    expect(dayKey(utc("2026-01-14T22:29:59"), 330)).toBe("2026-01-14"); // 03:59:59 in India
    expect(dayKey(utc("2026-01-14T22:30:00"), 330)).toBe("2026-01-15"); // 04:00 in India
  });
});

describe("daysBetween", () => {
  it("is 0 within one rollover day, even past midnight", () => {
    expect(daysBetween(utc("2026-01-14T10:00:00"), EET, utc("2026-01-14T23:30:00"), EET)).toBe(0);
  });

  it("counts calendar days, not 24-hour spans", () => {
    expect(daysBetween(utc("2026-01-14T21:00:00"), EET, utc("2026-01-15T02:00:00"), EET)).toBe(1);
  });

  it("is negative when the second time is earlier", () => {
    expect(daysBetween(utc("2026-01-20T10:00:00"), EET, utc("2026-01-15T10:00:00"), EET)).toBe(-5);
  });

  it("counts across month and year edges", () => {
    expect(daysBetween(utc("2026-02-27T10:00:00"), EET, utc("2026-03-01T10:00:00"), EET)).toBe(2);
    expect(daysBetween(utc("2026-12-31T10:00:00"), EET, utc("2027-01-01T10:00:00"), EET)).toBe(1);
  });

  it("counts the 23 and 25 hour DST days as one day each, each time at its own offset", () => {
    const before = utc("2026-03-28T10:00:00");
    expect(daysBetween(before, EET, utc("2026-03-29T09:00:00"), EEST)).toBe(1);
    expect(daysBetween(before, EET, utc("2026-04-04T09:00:00"), EEST)).toBe(7);
    const autumn = utc("2026-10-24T09:00:00");
    expect(daysBetween(autumn, EEST, utc("2026-10-25T10:00:00"), EET)).toBe(1);
    expect(daysBetween(autumn, EEST, utc("2026-10-31T10:00:00"), EET)).toBe(7);
  });

  it("reads each time at its own offset", () => {
    // 02:30 EET on 29 March, then 04:30 EEST after the clocks went forward.
    const [night, morning] = [utc("2026-03-29T00:30:00"), utc("2026-03-29T01:30:00")];
    expect(daysBetween(night, EET, morning, EEST)).toBe(1);
    // Read both at EET, the morning would be 03:30 and still the day before.
    expect(daysBetween(night, EET, morning, EET)).toBe(0);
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
