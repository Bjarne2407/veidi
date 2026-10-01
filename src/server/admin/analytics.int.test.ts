import { randomUUID } from "node:crypto";

import { beforeEach, describe, expect, it } from "vitest";

import { db } from "@/server/db/client";
import { event, invite, report, user } from "@/server/db/schema";
import { resetDatabase } from "@/test/db";

import { analyticsFunnel, analyticsTiles } from "./analytics";

const OFFSET = 120;
// 12:00 local on 2026-03-10 at +2 h; the app's day is 2026-03-10.
const NOW = new Date(Date.UTC(2026, 2, 10, 10, 0));

// A moment on local calendar day 2026-03-(10 + day) at hour:minute, at OFFSET.
function local(day: number, hour: number, minute = 0): number {
  return Date.UTC(2026, 2, 10 + day, hour, minute) - OFFSET * 60_000;
}

async function addUser(id: string, extra: Partial<typeof user.$inferInsert> = {}) {
  await db.insert(user).values({ id, name: id, email: `${id}@example.com`, ...extra });
}

async function addEvent(
  userId: string,
  atMs: number,
  kind = "time",
  offsetMin = OFFSET,
  ref = kind === "answer" ? "c01-1-01" : "session",
) {
  await db.insert(event).values({
    id: randomUUID(),
    userId,
    at: new Date(atMs),
    offsetMin,
    kind,
    ref,
    data: kind === "time" ? { ms: 60_000 } : {},
  } as typeof event.$inferInsert);
}

async function addReport(userId: string, resolvedAt: Date | null) {
  await db.insert(report).values({
    userId,
    category: "bug",
    note: "x",
    context: {} as typeof report.$inferInsert.context,
    resolvedAt,
  });
}

describe("analyticsTiles", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("gives zeros for an empty database", async () => {
    expect(await analyticsTiles(NOW)).toEqual({
      users: 0,
      activeToday: 0,
      active7Days: 0,
      answersToday: 0,
      openReports: 0,
    });
  });

  it("counts every user, guests and saved, even without events", async () => {
    await addUser("saved");
    await addUser("guest", { isAnonymous: true, email: "g@guest.invalid" });
    expect((await analyticsTiles(NOW)).users).toBe(2);
  });

  it("counts a user with two events today once, and answers per event", async () => {
    await addUser("a");
    await addEvent("a", local(0, 9), "answer");
    await addEvent("a", local(0, 10), "answer");
    await addEvent("a", local(0, 11), "time");
    const tiles = await analyticsTiles(NOW);
    expect(tiles).toMatchObject({ activeToday: 1, active7Days: 1, answersToday: 2 });
  });

  it("does not count a non-answer event in answers today", async () => {
    await addUser("a");
    await addEvent("a", local(0, 9), "lesson");
    await addEvent("a", local(0, 9, 5), "time");
    expect(await analyticsTiles(NOW)).toMatchObject({ activeToday: 1, answersToday: 0 });
  });

  it("puts an event before 4 am on the previous app day and one after on today", async () => {
    await addUser("before");
    await addUser("after");
    // 03:59 local on calendar day 0 is still app day -1; 04:00 is app day 0.
    await addEvent("before", local(0, 3, 59), "answer");
    await addEvent("after", local(0, 4, 0), "answer");
    // The latest event is the 04:00 one, so today is app day 0.
    const tiles = await analyticsTiles(NOW);
    expect(tiles).toMatchObject({ activeToday: 1, active7Days: 2, answersToday: 1 });
  });

  it("counts an event 6 days ago in the 7 days and one 7 days ago not", async () => {
    await addUser("six");
    await addUser("seven");
    await addUser("now");
    await addEvent("six", local(-6, 12));
    await addEvent("seven", local(-7, 12));
    await addEvent("now", local(0, 12));
    expect(await analyticsTiles(NOW)).toMatchObject({ activeToday: 1, active7Days: 2 });
  });

  it("reads today at the offset of the latest event in the log", async () => {
    await addUser("west");
    // 20:00 local on 2026-03-10 at -5 h is 01:00 UTC on the 11th: app day is the 10th.
    const nowWest = new Date(Date.UTC(2026, 2, 11, 1, 0));
    await addEvent("west", Date.UTC(2026, 2, 10, 20, 0) + 300 * 60_000, "answer", -300);
    expect(await analyticsTiles(nowWest)).toMatchObject({ activeToday: 1, answersToday: 1 });
    // Read at offset 0 the moment would be the 11th and the event would not be today.
  });

  it("counts only open reports", async () => {
    await addUser("a");
    await addReport("a", null);
    await addReport("a", null);
    await addReport("a", new Date(Date.UTC(2026, 2, 9)));
    expect((await analyticsTiles(NOW)).openReports).toBe(2);
  });
});

const L1 = "u01-1";
const ZERO = {
  invited: 0,
  started: 0,
  lessonOneDone: 0,
  saved: 0,
  backNextDay: 0,
  activeAfter7Days: 0,
};

// An invited guest by default; `saved` makes it an account.
async function addInvited(id: string, saved = false) {
  await db
    .insert(invite)
    .values({ code: `code-${id}`, label: id })
    .onConflictDoNothing();
  await addUser(id, { inviteCode: `code-${id}`, isAnonymous: !saved });
}

const lesson1 = (id: string, atMs: number, ref = L1) => addEvent(id, atMs, "lesson", OFFSET, ref);

describe("analyticsFunnel", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("gives zeros for an empty database", async () => {
    expect(await analyticsFunnel(L1)).toEqual(ZERO);
  });

  it("steps down one user per stage across a cohort of six", async () => {
    await addInvited("u1");
    await addInvited("u2");
    await addInvited("u3");
    await addInvited("u4", true);
    await addInvited("u5", true);
    await addInvited("u6", true);
    await addEvent("u2", local(0, 9));
    await lesson1("u3", local(0, 9));
    for (const id of ["u4", "u5", "u6"]) await lesson1(id, local(0, 9));
    await addEvent("u5", local(1, 9));
    await addEvent("u6", local(1, 9));
    await addEvent("u6", local(7, 9));
    expect(await analyticsFunnel(L1)).toEqual({
      invited: 6,
      started: 5,
      lessonOneDone: 4,
      saved: 3,
      backNextDay: 2,
      activeAfter7Days: 1,
    });
  });

  it("counts a user without an invite code nowhere", async () => {
    await addUser("walkin");
    await lesson1("walkin", local(0, 9));
    await addEvent("walkin", local(1, 9));
    await addEvent("walkin", local(7, 9));
    expect(await analyticsFunnel(L1)).toEqual(ZERO);
  });

  it("stops an invited guest who came back but never saved at lesson 1 done", async () => {
    await addInvited("guest");
    await lesson1("guest", local(0, 9));
    await addEvent("guest", local(1, 9));
    await addEvent("guest", local(7, 9));
    expect(await analyticsFunnel(L1)).toEqual({
      ...ZERO,
      invited: 1,
      started: 1,
      lessonOneDone: 1,
    });
  });

  it("does not count a user back on day 2 but not day 1 as back next day", async () => {
    await addInvited("late", true);
    await lesson1("late", local(0, 9));
    await addEvent("late", local(2, 9));
    expect(await analyticsFunnel(L1)).toMatchObject({ saved: 1, backNextDay: 0 });
  });

  it("counts an event 7 days after the first and not 6", async () => {
    await addInvited("six", true);
    await addInvited("seven", true);
    for (const id of ["six", "seven"]) {
      await lesson1(id, local(0, 9));
      await addEvent(id, local(1, 9));
    }
    await addEvent("six", local(6, 9));
    await addEvent("seven", local(7, 9));
    expect(await analyticsFunnel(L1)).toMatchObject({ backNextDay: 2, activeAfter7Days: 1 });
  });

  it("does not count active after 7 days without the next-day return", async () => {
    await addInvited("skip", true);
    await lesson1("skip", local(0, 9));
    await addEvent("skip", local(7, 9));
    expect(await analyticsFunnel(L1)).toMatchObject({ backNextDay: 0, activeAfter7Days: 0 });
  });

  it("reads next day across the 4 am rollover with the event's own offset", async () => {
    await addInvited("night", true);
    // 01:00 local on day 1 is still app day 0: not a next-day return.
    await lesson1("night", local(0, 22));
    await addEvent("night", local(1, 1));
    expect(await analyticsFunnel(L1)).toMatchObject({ saved: 1, backNextDay: 0 });
    // 04:00 local on day 1 is app day 1.
    await addEvent("night", local(1, 4));
    expect(await analyticsFunnel(L1)).toMatchObject({ backNextDay: 1 });
  });

  it("reads each event at its own offset, not the latest one", async () => {
    await addInvited("travel", true);
    await lesson1("travel", local(0, 9));
    // 22:00 local on the 11th at -5 h is 03:00 UTC on the 12th: read at UTC or at +2 h it
    // would be the 12th, read at its own offset it is the 11th, day 1 of the cohort.
    await addEvent("travel", Date.UTC(2026, 2, 12, 3, 0), "time", -300);
    expect(await analyticsFunnel(L1)).toMatchObject({ backNextDay: 1 });
  });

  it("does not count a lesson event for another lesson as lesson 1", async () => {
    await addInvited("other", true);
    await lesson1("other", local(0, 9), "u01-2");
    expect(await analyticsFunnel(L1)).toEqual({ ...ZERO, invited: 1, started: 1 });
  });
});
