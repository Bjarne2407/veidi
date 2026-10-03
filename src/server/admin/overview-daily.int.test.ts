import { randomUUID } from "node:crypto";

import { beforeEach, describe, expect, it } from "vitest";

import { db } from "@/server/db/client";
import { event, user } from "@/server/db/schema";
import { resetDatabase } from "@/test/db";

import { dailyOverview } from "./overview-daily";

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

async function addEvent(
  userId: string,
  atMs: number,
  kind: string,
  data: object,
  offsetMin = OFFSET,
) {
  await db.insert(event).values({
    id: randomUUID(),
    userId,
    at: new Date(atMs),
    offsetMin,
    kind,
    ref: kind === "time" ? "session" : "p1",
    data,
  } as typeof event.$inferInsert);
}

const answer = (userId: string, atMs: number, result: string, offsetMin = OFFSET) =>
  addEvent(userId, atMs, "answer", { result }, offsetMin);
const spent = (userId: string, atMs: number, ms: number) => addEvent(userId, atMs, "time", { ms });

describe("dailyOverview", () => {
  beforeEach(async () => {
    await resetDatabase();
    await addUser("a");
    await addUser("b");
  });

  it("gives 30 zero rows, oldest first, ending on today, for an empty database", async () => {
    const rows = await dailyOverview(NOW);
    expect(rows).toHaveLength(30);
    expect(rows[0]).toEqual({ day: "2026-02-09", people: 0, right: 0, wrong: 0, minutes: 0 });
    expect(rows[29]).toEqual({ day: "2026-03-10", people: 0, right: 0, wrong: 0, minutes: 0 });
  });

  it("counts people, right, wrong and minutes per app day", async () => {
    // Today 2026-03-10 (user a, +2 h): 04:00 ok and 08:00 ok, 09:00 almost, 10:00 wrong
    // -> right 3 (almost counts as right), wrong 1; time 90 000 ms + 60 000 ms = 150 000 ms
    // = 2.5 min, rounded to 3; one person.
    await answer("a", local(0, 4, 0), "ok");
    await answer("a", local(0, 8), "ok");
    await answer("a", local(0, 9), "almost");
    await spent("a", local(0, 10), 90_000);
    await spent("a", local(0, 10), 60_000);
    await answer("a", local(0, 10), "wrong");
    // 2026-03-09: user a at 03:59 local on 03-10 is before the 4 am rollover, so app day
    // 03-09, wrong; user b (-5 h) at 23:00 local on 03-09 is app day 03-09, wrong
    // -> people 2, right 0, wrong 2.
    await answer("a", local(0, 3, 59), "wrong");
    await answer("b", local(-1, 23, 0, -300), "wrong", -300);
    // 2026-03-08: user b (-5 h) at 03:59 local on 03-09 is before the rollover, so app day
    // 03-08 -> people 1, right 1.
    await answer("b", local(-1, 3, 59, -300), "ok", -300);
    // 30-day edge: 12:00 local on 02-09 is the first row; 02-08 is outside.
    await answer("a", local(-29, 12), "ok");
    await answer("a", local(-30, 12), "ok");

    const rows = await dailyOverview(NOW);
    const on = (day: string) => rows.find((r) => r.day === day);
    expect(on("2026-03-10")).toEqual({
      day: "2026-03-10",
      people: 1,
      right: 3,
      wrong: 1,
      minutes: 3,
    });
    expect(on("2026-03-09")).toEqual({
      day: "2026-03-09",
      people: 2,
      right: 0,
      wrong: 2,
      minutes: 0,
    });
    expect(on("2026-03-08")).toEqual({
      day: "2026-03-08",
      people: 1,
      right: 1,
      wrong: 0,
      minutes: 0,
    });
    expect(rows[0]).toEqual({ day: "2026-02-09", people: 1, right: 1, wrong: 0, minutes: 0 });
    // right: 3 + 0 + 1 + 1 = 5 and wrong 1 + 2 = 3 over all rows; the 02-08 answer is not counted.
    expect(rows.reduce((n, r) => n + r.right, 0)).toBe(5);
    expect(rows.reduce((n, r) => n + r.wrong, 0)).toBe(3);
  });

  it("counts a huge time slice as one hour without overflowing", async () => {
    await spent("a", local(0, 10), 200_000_000_000_000);
    const rows = await dailyOverview(NOW);
    expect(rows[29]?.minutes).toBe(60);
  });
});
