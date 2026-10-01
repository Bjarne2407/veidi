import { describe, expect, it } from "vitest";

import { deletionDateAfterWarning, retentionAction, retentionCutoffs } from "./retention";

const utc = (iso: string) => new Date(`${iso}Z`);
const plus = (date: Date, ms: number) => new Date(date.getTime() + ms);

const NOW = utc("2026-10-01T12:00:00.000");
// What retentionCutoffs(NOW) has to come to, written out by hand.
const GUEST_CUTOFF = utc("2026-09-01T12:00:00.000");
const WARN_CUTOFF = utc("2025-10-15T12:00:00.000");
const DELETE_CUTOFF = utc("2025-10-01T12:00:00.000");
const WARNED_BEFORE = utc("2026-09-17T12:00:00.000");

const guest = (lastActivity: Date, warnedAt: Date | null = null) =>
  retentionAction(NOW, { lastActivity, isGuest: true, warnedAt });
const account = (lastActivity: Date, warnedAt: Date | null = null) =>
  retentionAction(NOW, { lastActivity, isGuest: false, warnedAt });

describe("retentionCutoffs", () => {
  it("puts guests 30 days back, accounts 12 months back and the warning 14 days before that", () => {
    expect(retentionCutoffs(NOW)).toEqual({
      guestInactiveSince: GUEST_CUTOFF,
      warnInactiveSince: WARN_CUTOFF,
      deleteInactiveSince: DELETE_CUTOFF,
      warnedBefore: WARNED_BEFORE,
    });
  });

  it("keeps the time of day to the millisecond and leaves now alone", () => {
    const now = utc("2026-07-31T23:59:59.999");

    expect(retentionCutoffs(now)).toEqual({
      guestInactiveSince: utc("2026-07-01T23:59:59.999"),
      warnInactiveSince: utc("2025-08-14T23:59:59.999"),
      deleteInactiveSince: utc("2025-07-31T23:59:59.999"),
      warnedBefore: utc("2026-07-17T23:59:59.999"),
    });
    expect(now).toEqual(utc("2026-07-31T23:59:59.999"));
  });

  it("counts 12 months as calendar months, 366 days across a leap day", () => {
    const { deleteInactiveSince, warnInactiveSince } = retentionCutoffs(
      utc("2028-03-01T12:00:00.000"),
    );

    expect(deleteInactiveSince).toEqual(utc("2027-03-01T12:00:00.000"));
    expect(warnInactiveSince).toEqual(utc("2027-03-15T12:00:00.000"));
  });

  it("goes back to Feb 28 from a leap day, not on to Mar 1", () => {
    const { deleteInactiveSince, warnInactiveSince } = retentionCutoffs(
      utc("2028-02-29T12:00:00.000"),
    );

    expect(deleteInactiveSince).toEqual(utc("2027-02-28T12:00:00.000"));
    expect(warnInactiveSince).toEqual(utc("2027-03-14T12:00:00.000"));
  });

  it("counts the 14 warning days over a leap day as days", () => {
    const { deleteInactiveSince, warnInactiveSince } = retentionCutoffs(
      utc("2029-02-28T12:00:00.000"),
    );

    expect(deleteInactiveSince).toEqual(utc("2028-02-28T12:00:00.000"));
    expect(warnInactiveSince).toEqual(utc("2028-03-13T12:00:00.000"));
  });

  it("works in UTC across a year boundary", () => {
    const { guestInactiveSince, deleteInactiveSince, warnedBefore } = retentionCutoffs(
      utc("2027-01-01T00:30:00.000"),
    );

    expect(guestInactiveSince).toEqual(utc("2026-12-02T00:30:00.000"));
    expect(deleteInactiveSince).toEqual(utc("2026-01-01T00:30:00.000"));
    expect(warnedBefore).toEqual(utc("2026-12-18T00:30:00.000"));
  });
});

describe("retentionAction for a guest", () => {
  it("deletes a guest inactive for 30 days or more, to the millisecond", () => {
    expect(guest(plus(GUEST_CUTOFF, -1))).toBe("delete");
    expect(guest(GUEST_CUTOFF)).toBe("delete");
    expect(guest(plus(GUEST_CUTOFF, 1))).toBe("keep");
  });

  it("never warns a guest, whatever warnedAt holds", () => {
    const longAgo = utc("2024-01-01T00:00:00.000");

    expect(guest(longAgo)).toBe("delete");
    expect(guest(longAgo, longAgo)).toBe("delete");
    expect(guest(longAgo, plus(NOW, -1))).toBe("delete");
    expect(guest(plus(GUEST_CUTOFF, 1), longAgo)).toBe("keep");
    expect(guest(NOW, NOW)).toBe("keep");
  });
});

describe("retentionAction for an account", () => {
  it("keeps an account that was active after the warning cutoff", () => {
    expect(account(NOW)).toBe("keep");
    expect(account(plus(WARN_CUTOFF, 1))).toBe("keep");
  });

  it("does not delete an account at the guests' 30 days", () => {
    expect(account(plus(GUEST_CUTOFF, -1))).toBe("keep");
  });

  it("warns an unwarned account inactive for 12 months minus 14 days or more, to the millisecond", () => {
    expect(account(plus(WARN_CUTOFF, -1))).toBe("warn");
    expect(account(WARN_CUTOFF)).toBe("warn");
    expect(account(plus(WARN_CUTOFF, 1))).toBe("keep");
  });

  it("warns first when an account is past 12 months and was never warned", () => {
    expect(account(DELETE_CUTOFF)).toBe("warn");
    expect(account(plus(DELETE_CUTOFF, -1))).toBe("warn");
    expect(account(utc("2020-01-01T00:00:00.000"))).toBe("warn");
  });

  it("waits while the warning is less than 14 days old", () => {
    const lastActivity = plus(DELETE_CUTOFF, -1);

    expect(account(lastActivity, plus(WARNED_BEFORE, 1))).toBe("keep");
    expect(account(lastActivity, plus(NOW, -1))).toBe("keep");
    expect(account(WARN_CUTOFF, plus(NOW, -1))).toBe("keep");
  });

  it("deletes once the warning is 14 days old or more, to the millisecond", () => {
    const lastActivity = plus(DELETE_CUTOFF, -1);

    expect(account(lastActivity, plus(WARNED_BEFORE, -1))).toBe("delete");
    expect(account(lastActivity, WARNED_BEFORE)).toBe("delete");
    expect(account(lastActivity, plus(WARNED_BEFORE, 1))).toBe("keep");
  });

  it("deletes a warned account only at 12 months or more of inactivity, to the millisecond", () => {
    expect(account(plus(DELETE_CUTOFF, -1), WARNED_BEFORE)).toBe("delete");
    expect(account(DELETE_CUTOFF, WARNED_BEFORE)).toBe("delete");
    expect(account(plus(DELETE_CUTOFF, 1), WARNED_BEFORE)).toBe("keep");
  });

  it("takes a warning at the very moment of the last activity as still standing", () => {
    const lastActivity = utc("2025-06-01T00:00:00.000");

    expect(account(lastActivity, lastActivity)).toBe("delete");
    expect(account(lastActivity, plus(lastActivity, -1))).toBe("warn");
  });

  it("keeps an account that came back after its warning", () => {
    const warnedAt = utc("2026-09-01T00:00:00.000");

    expect(account(plus(warnedAt, 1), warnedAt)).toBe("keep");
    expect(account(plus(NOW, -1), warnedAt)).toBe("keep");
  });

  it("warns again when an account that came back after a warning goes quiet once more", () => {
    const warnedAt = utc("2024-09-01T00:00:00.000");

    expect(account(WARN_CUTOFF, warnedAt)).toBe("warn");
    expect(account(plus(WARN_CUTOFF, 1), warnedAt)).toBe("keep");
    // Past 12 months with only the void warning: warned again, not deleted.
    expect(account(plus(DELETE_CUTOFF, -1), warnedAt)).toBe("warn");
  });
});

describe("deletionDateAfterWarning", () => {
  it("is 14 days of 24 hours after the warning", () => {
    expect(deletionDateAfterWarning(utc("2026-09-17T12:00:00.000"))).toEqual(NOW);
    expect(deletionDateAfterWarning(utc("2028-02-20T08:15:30.123"))).toEqual(
      utc("2028-03-05T08:15:30.123"),
    );
  });

  it("is the first moment the delete rule fires for an account inactive long enough", () => {
    const lastActivity = utc("2025-01-01T00:00:00.000");
    const warnedAt = utc("2026-09-17T12:00:00.000");
    const subject = { lastActivity, isGuest: false, warnedAt };
    const announced = deletionDateAfterWarning(warnedAt);

    expect(retentionAction(plus(announced, -1), subject)).toBe("keep");
    expect(retentionAction(announced, subject)).toBe("delete");
  });

  it("can come a day before the delete rule fires when the 14 days cross a leap day", () => {
    // Warned on the first possible day for this last activity; 12 calendar
    // months are up one day after the announced date.
    const lastActivity = utc("2027-03-06T12:00:00.000");
    const warnedAt = utc("2028-02-20T12:00:00.000");
    const subject = { lastActivity, isGuest: false, warnedAt };
    const announced = deletionDateAfterWarning(warnedAt);

    expect(retentionAction(warnedAt, { ...subject, warnedAt: null })).toBe("warn");
    expect(retentionAction(announced, subject)).toBe("keep");
    expect(retentionAction(utc("2028-03-06T11:59:59.999"), subject)).toBe("keep");
    expect(retentionAction(utc("2028-03-06T12:00:00.000"), subject)).toBe("delete");
  });
});

// The three rules written a second time, as predicates over one user and fed
// the cutoffs the job passes: the test's own model, copied by hand from the
// SQL conditions and not the SQL itself (retention.int.test.ts runs that). So
// this compares retentionAction with the model. Bans are in neither: the SQL
// conditions check them, retentionAction never sees a banned account.
describe("retentionAction and the candidate selects", () => {
  const cutoffs = retentionCutoffs(NOW);
  const at = (date: Date) => date.getTime();

  function selected(subject: { lastActivity: Date; isGuest: boolean; warnedAt: Date | null }) {
    const { lastActivity, isGuest, warnedAt } = subject;
    const staleGuest = isGuest && at(lastActivity) <= at(cutoffs.guestInactiveSince);
    const toWarn =
      !isGuest &&
      at(lastActivity) <= at(cutoffs.warnInactiveSince) &&
      (warnedAt === null || at(warnedAt) < at(lastActivity));
    const toDelete =
      !isGuest &&
      at(lastActivity) <= at(cutoffs.deleteInactiveSince) &&
      warnedAt !== null &&
      at(warnedAt) >= at(lastActivity) &&
      at(warnedAt) <= at(cutoffs.warnedBefore);
    return { staleGuest, toWarn, toDelete };
  }

  const around = (date: Date) => [plus(date, -1), date, plus(date, 1)];
  const activities = [
    utc("2020-01-01T00:00:00.000"),
    ...around(DELETE_CUTOFF),
    ...around(WARN_CUTOFF),
    ...around(GUEST_CUTOFF),
    ...around(WARNED_BEFORE),
    plus(NOW, -1),
  ];
  const subjects = activities.flatMap((lastActivity) => {
    const warnings = [null, ...around(lastActivity), ...around(WARNED_BEFORE), plus(NOW, -1)];
    return warnings.flatMap((warnedAt) => [
      { lastActivity, isGuest: true, warnedAt },
      { lastActivity, isGuest: false, warnedAt },
    ]);
  });

  it("decides for every user what the selects would pick", () => {
    const expected = subjects.map((subject) => {
      const { staleGuest, toWarn, toDelete } = selected(subject);
      if (staleGuest || toDelete) return "delete";
      return toWarn ? "warn" : "keep";
    });

    expect(subjects.map((subject) => retentionAction(NOW, subject))).toEqual(expected);
    expect(new Set(expected)).toEqual(new Set(["keep", "warn", "delete"]));
  });

  it("never has two selects pick the same user", () => {
    const picks = subjects.map((subject) => {
      const { staleGuest, toWarn, toDelete } = selected(subject);
      return [staleGuest, toWarn, toDelete].filter(Boolean).length;
    });

    expect(Math.max(...picks)).toBe(1);
  });
});
