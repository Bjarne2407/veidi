import { randomUUID } from "node:crypto";

import { beforeEach, describe, expect, it } from "vitest";

import { db } from "@/server/db/client";
import { event, user } from "@/server/db/schema";
import { resetDatabase } from "@/test/db";

import { dailyActiveUsers } from "./analytics";

const OFFSET = 120;
// 12:00 local on 2026-03-10 at +2 h; the app's day is 2026-03-10.
const NOW = new Date(Date.UTC(2026, 2, 10, 10, 0));

// A moment on local calendar day 2026-03-(10 + day) at hour:minute, at the given offset.
function local(day: number, hour: number, minute = 0, offsetMin = OFFSET): number {
  return Date.UTC(2026, 2, 10 + day, hour, minute) - offsetMin * 60_000;
}

async function addUser(id: string) {
  await db.insert(user).values({ id, name: id, email: `${id}@example.com` });
}

async function addEvent(userId: string, atMs: number, offsetMin = OFFSET) {
  await db.insert(event).values({
    id: randomUUID(),
    userId,
    at: new Date(atMs),
    offsetMin,
    kind: "time",
    ref: "session",
    data: { ms: 60_000 },
  } as typeof event.$inferInsert);
}

const usersOn = (rows: { day: string; users: number }[], day: string) =>
  rows.find((r) => r.day === day)?.users;

describe("dailyActiveUsers", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("gives 30 zero-filled days, oldest first, ending on today, for an empty database", async () => {
    const rows = await dailyActiveUsers(NOW);
    expect(rows).toHaveLength(30);
    expect(rows[0]).toEqual({ day: "2026-02-09", users: 0 });
    expect(rows[29]).toEqual({ day: "2026-03-10", users: 0 });
    expect(rows.map((r) => r.day)).toEqual([...rows.map((r) => r.day)].sort());
    expect(rows.every((r) => r.users === 0)).toBe(true);
  });

  it("counts a user with several events on a day once", async () => {
    await addUser("a");
    await addEvent("a", local(0, 8));
    await addEvent("a", local(0, 9));
    await addEvent("a", local(0, 15));
    expect(usersOn(await dailyActiveUsers(NOW), "2026-03-10")).toBe(1);
  });

  it("counts two users on the same day twice", async () => {
    await addUser("a");
    await addUser("b");
    await addEvent("a", local(-1, 10));
    await addEvent("b", local(-1, 11));
    await addEvent("a", local(0, 10));
    const rows = await dailyActiveUsers(NOW);
    expect(usersOn(rows, "2026-03-09")).toBe(2);
    expect(usersOn(rows, "2026-03-10")).toBe(1);
  });

  it("includes an event 29 days ago and leaves out one 30 days ago", async () => {
    await addUser("a");
    await addEvent("a", local(-29, 12));
    await addEvent("a", local(-30, 12));
    const rows = await dailyActiveUsers(NOW);
    expect(rows[0]).toEqual({ day: "2026-02-09", users: 1 });
    expect(rows.reduce((sum, r) => sum + r.users, 0)).toBe(1);
  });

  it("puts a 03:59 event on the previous day and a 04:00 event on its own day", async () => {
    await addUser("a");
    await addEvent("a", local(-1, 3, 59));
    await addEvent("a", local(0, 4, 0));
    const rows = await dailyActiveUsers(NOW);
    expect(usersOn(rows, "2026-03-08")).toBe(1);
    expect(usersOn(rows, "2026-03-09")).toBe(0);
    expect(usersOn(rows, "2026-03-10")).toBe(1);
  });

  it("takes today from the offset of the latest event", async () => {
    await addUser("a");
    // At -10 h, NOW (10:00 UTC) is 00:00 on 2026-03-10 minus the 4 am rollover: 2026-03-09.
    await addEvent("a", Date.UTC(2026, 2, 10, 9, 0), -600);
    const rows = await dailyActiveUsers(NOW);
    expect(rows[29]?.day).toBe("2026-03-09");
    expect(rows[29]?.users).toBe(1);
  });
});
