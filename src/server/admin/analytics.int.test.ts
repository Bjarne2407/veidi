import { randomUUID } from "node:crypto";

import { beforeEach, describe, expect, it } from "vitest";

import { db } from "@/server/db/client";
import { event, report, user } from "@/server/db/schema";
import { resetDatabase } from "@/test/db";

import { analyticsTiles } from "./analytics";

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

async function addEvent(userId: string, atMs: number, kind = "time", offsetMin = OFFSET) {
  await db.insert(event).values({
    id: randomUUID(),
    userId,
    at: new Date(atMs),
    offsetMin,
    kind,
    ref: kind === "answer" ? "c01-1-01" : "session",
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
