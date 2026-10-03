import { randomUUID } from "node:crypto";

import { beforeEach, describe, expect, it } from "vitest";

import { db } from "@/server/db/client";
import { event, user } from "@/server/db/schema";
import { resetDatabase } from "@/test/db";

import { latestSessions, practiceHours } from "./overview-sessions";

// 12:00 local on 2026-03-10 at +2 h; the app's day is 2026-03-10.
const NOW = new Date(Date.UTC(2026, 2, 10, 10, 0));
const MIN = 60_000;

// A UTC moment on 2026-03-09 (the day before NOW).
const at = (hour: number, minute: number, second = 0, milli = 0) =>
  Date.UTC(2026, 2, 9, hour, minute, second, milli);

async function addUser(id: string, guest = false) {
  await db.insert(user).values({
    id,
    name: id,
    email: guest ? `${id}@guest.invalid` : `${id}@example.com`,
    isAnonymous: guest,
  });
}

async function addEvent(
  userId: string,
  atMs: number,
  kind: string,
  ref: string,
  data: object,
  offsetMin = 120,
) {
  await db.insert(event).values({
    id: randomUUID(),
    userId,
    at: new Date(atMs),
    offsetMin,
    kind,
    ref,
    data,
  } as typeof event.$inferInsert);
}

// A time event (one slice) that ends at atMs and lasted ms.
const slice = (userId: string, atMs: number, ms: number, offsetMin = 120) =>
  addEvent(userId, atMs, "time", "session", { ms }, offsetMin);
const answer = (userId: string, atMs: number) =>
  addEvent(userId, atMs, "answer", "p1", { result: "ok" });
const lesson = (userId: string, atMs: number, ref: string) =>
  addEvent(userId, atMs, "lesson", ref, {});

// Two slices of one minute each; the second starts 3 minutes after the first ended.
async function twoSlices(userId: string, endHour: number, endMinute: number) {
  await slice(userId, at(endHour, endMinute), MIN);
  await slice(userId, at(endHour, endMinute + 3), MIN);
}

describe("practiceHours", () => {
  beforeEach(async () => {
    await resetDatabase();
    await addUser("a");
    await addUser("b");
  });

  it("counts a session once, in the weekday and hour of its last slice on the learner's clock", async () => {
    // 2026-03-10 is a Tuesday, so 03-05 is a Thursday, 03-06 a Friday, 02-26 a Thursday and
    // 02-09 a Monday. Today (+2 h) is 03-10, so the window is 02-09 through 03-10.
    // a, Thursday 03-05: slices end 09:00, 09:05, 09:10 UTC (starts 08:58, 09:03, 09:09:
    // gaps 3 and 4 minutes) = one session ending 09:10 UTC = 11:10 local -> (4, 11).
    await slice("a", Date.UTC(2026, 2, 5, 9, 0), 2 * MIN);
    await slice("a", Date.UTC(2026, 2, 5, 9, 5), 2 * MIN);
    await slice("a", Date.UTC(2026, 2, 5, 9, 10), MIN);
    // a, Thursday 02-26: ends 09:30 UTC = 11:30 local -> (4, 11) again: count 2.
    await slice("a", Date.UTC(2026, 1, 26, 9, 27), MIN);
    await slice("a", Date.UTC(2026, 1, 26, 9, 30), MIN);
    // b, Friday 03-06: the first slice (offset 0) ends 23:25, the last at 23:30 UTC with offset
    // 180 (gap 4 minutes) = 02:30 local on Saturday 03-07 -> (6, 2). The last slice's offset
    // is the one used. Its app day is 03-06 (22:30 after the 4 am shift).
    await slice("b", Date.UTC(2026, 2, 6, 23, 25), MIN, 0);
    await slice("b", Date.UTC(2026, 2, 6, 23, 30), MIN, 180);
    // Monday 02-09 12:00 UTC = 14:00 local, app day 02-09, the first day inside -> (1, 14).
    await slice("a", Date.UTC(2026, 1, 9, 11, 57), MIN);
    await slice("a", Date.UTC(2026, 1, 9, 12, 0), MIN);
    // Sunday 02-08 12:00 UTC, app day 02-08: outside the 30 days, not counted.
    await slice("a", Date.UTC(2026, 1, 8, 11, 57), MIN);
    await slice("a", Date.UTC(2026, 1, 8, 12, 0), MIN);

    expect(await practiceHours(NOW)).toEqual([
      { weekday: 1, hour: 14, count: 1 },
      { weekday: 4, hour: 11, count: 2 },
      { weekday: 6, hour: 2, count: 1 },
    ]);
  });

  it("does not count a session whose last slice is after now, even on today's app day", async () => {
    // NOW is 10:00 UTC on 03-10; this slice ends 11:00 UTC, still app day 03-10.
    await slice("a", Date.UTC(2026, 2, 10, 11, 0), MIN);
    expect(await practiceHours(NOW)).toEqual([]);
  });

  it("gives nothing for an empty log", async () => {
    expect(await practiceHours(NOW)).toEqual([]);
  });
});

describe("latestSessions", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("shows the email of a saved user and null for a guest, newest end first", async () => {
    await addUser("s");
    await addUser("g", true);
    // s: ends 09:00 and 09:03 (start 09:02:30, gap 2.5 min), ms 60 000 + 30 000 = 90 000.
    await slice("s", at(9, 0), MIN);
    await slice("s", at(9, 3), 30_000);
    // g: ends 10:00 and 10:04 (start 10:03, gap 3 min), ms 120 000 + 60 000 = 180 000.
    await slice("g", at(10, 0), 2 * MIN);
    await slice("g", at(10, 4), MIN);

    expect(await latestSessions(NOW)).toEqual([
      {
        userId: "g",
        email: null,
        endedAt: "2026-03-09T10:04:00.000Z",
        ms: 180_000,
        answers: 0,
        startedLesson: false,
        unit: null,
      },
      {
        userId: "s",
        email: "s@example.com",
        endedAt: "2026-03-09T09:03:00.000Z",
        ms: 90_000,
        answers: 0,
        startedLesson: false,
        unit: null,
      },
    ]);
  });

  it("counts answers inclusive of the window edges and flags a lesson started inside it", async () => {
    await addUser("a");
    await addUser("b");
    // a: slices end 09:00 (start 08:59) and 09:04 (start 09:03); window 08:59:00.000 to
    // 09:04:00.000. Answers at 08:58:59.999 (out), 08:59:00.000, 09:02, 09:04:00.000 (in),
    // 09:04:00.001 (out) -> 3. A lesson u2-1 at 09:01 is inside.
    await slice("a", at(9, 0), MIN);
    await slice("a", at(9, 4), MIN);
    await answer("a", at(8, 58, 59, 999));
    await answer("a", at(8, 59));
    await answer("a", at(9, 2));
    await answer("a", at(9, 4));
    await answer("a", at(9, 4, 0, 1));
    await lesson("a", at(9, 1), "u2-1");
    // b: slices end 11:00 (start 10:59) and 11:04; the lesson u1-1 at 10:58:59.999 is 1 ms
    // before the window, so startedLesson is false, but the furthest unit is still 1.
    await slice("b", at(11, 0), MIN);
    await slice("b", at(11, 4), MIN);
    await lesson("b", at(10, 58, 59, 999), "u1-1");

    const rows = await latestSessions(NOW);
    expect(rows.map((r) => [r.userId, r.answers, r.startedLesson, r.unit])).toEqual([
      ["b", 0, false, 1],
      ["a", 3, true, 2],
    ]);
  });

  it("returns only the five newest of six sessions", async () => {
    await addUser("a");
    // Six sessions, ending at 01:03, 02:03 ... 06:03 UTC; the one ending 01:03 is left out.
    for (let hour = 1; hour <= 6; hour++) await twoSlices("a", hour, 0);

    const rows = await latestSessions(NOW);
    expect(rows.map((r) => r.endedAt)).toEqual([
      "2026-03-09T06:03:00.000Z",
      "2026-03-09T05:03:00.000Z",
      "2026-03-09T04:03:00.000Z",
      "2026-03-09T03:03:00.000Z",
      "2026-03-09T02:03:00.000Z",
    ]);
    expect(rows.every((r) => r.ms === 2 * MIN)).toBe(true);
  });

  it("keeps breaks up to exactly 5 minutes in one session and splits a longer one", async () => {
    await addUser("a");
    // 08:00 and 08:05 (start 08:04, gap 4 min): one session, ms 120 000, ends 08:05.
    await slice("a", at(8, 0), MIN);
    await slice("a", at(8, 5), MIN);
    // 09:00 and 09:06 (start 09:05:00, gap exactly 5 min): one session, ms 120 000, ends 09:06.
    await slice("a", at(9, 0), MIN);
    await slice("a", at(9, 6), MIN);
    // 10:00 and 10:07 (start 10:06, gap 6 min): two sessions of 60 000 ms, ending 10:07, 10:00.
    await slice("a", at(10, 0), MIN);
    await slice("a", at(10, 7), MIN);

    const rows = await latestSessions(NOW);
    expect(rows.map((r) => [r.endedAt, r.ms])).toEqual([
      ["2026-03-09T10:07:00.000Z", MIN],
      ["2026-03-09T10:00:00.000Z", MIN],
      ["2026-03-09T09:06:00.000Z", 2 * MIN],
      ["2026-03-09T08:05:00.000Z", 2 * MIN],
    ]);
  });

  it("keeps two users practising at the same time apart", async () => {
    await addUser("a");
    await addUser("b");
    // a ends 09:00 and 09:03, b ends 09:01 and 09:04: interleaved, two sessions of 120 000 ms.
    await slice("a", at(9, 0), MIN);
    await slice("b", at(9, 1), MIN);
    await slice("a", at(9, 3), MIN);
    await slice("b", at(9, 4), MIN);

    const rows = await latestSessions(NOW);
    expect(rows.map((r) => [r.userId, r.endedAt, r.ms])).toEqual([
      ["b", "2026-03-09T09:04:00.000Z", 2 * MIN],
      ["a", "2026-03-09T09:03:00.000Z", 2 * MIN],
    ]);
  });

  it("shows the furthest unit for a person reviewing an earlier one, and null without a lesson", async () => {
    await addUser("a");
    await addUser("b");
    // a has lesson events for units 1 and 3 days ago, so the furthest unit is 3, although
    // today's session has no lesson event at all.
    await lesson("a", Date.UTC(2026, 2, 1, 9, 0), "u3-1");
    await lesson("a", Date.UTC(2026, 2, 2, 9, 0), "u1-2");
    await twoSlices("a", 9, 0);
    // b has only answers and time: unit null.
    await twoSlices("b", 8, 0);
    await answer("b", at(8, 1));

    const rows = await latestSessions(NOW);
    expect(rows.map((r) => [r.userId, r.unit, r.startedLesson])).toEqual([
      ["a", 3, false],
      ["b", null, false],
    ]);
  });

  it("returns the true ms of a session under a minute", async () => {
    await addUser("a");
    // 09:00 (20 000 ms) and 09:01 (start 09:00:45, gap 45 s, 15 000 ms): 35 000 ms.
    await slice("a", at(9, 0), 20_000);
    await slice("a", at(9, 1), 15_000);

    const rows = await latestSessions(NOW);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.ms).toBe(35_000);
  });

  it("ignores a session that ends after now", async () => {
    await addUser("a");
    await twoSlices("a", 9, 0);
    // Ends 10:33 UTC on 03-10, after NOW (10:00).
    await slice("a", Date.UTC(2026, 2, 10, 10, 30), MIN);
    await slice("a", Date.UTC(2026, 2, 10, 10, 33), MIN);

    const rows = await latestSessions(NOW);
    expect(rows.map((r) => r.endedAt)).toEqual(["2026-03-09T09:03:00.000Z"]);
  });
});

describe("sessions with a huge time slice", () => {
  beforeEach(async () => {
    await resetDatabase();
    await addUser("a");
  });

  it("counts the slice as one hour in latestSessions and practiceHours", async () => {
    await slice("a", at(9, 0), 200_000_000_000_000);
    const sessions = await latestSessions(NOW);
    expect(sessions).toHaveLength(1);
    expect(sessions[0]?.ms).toBe(3_600_000);
    const hours = await practiceHours(NOW);
    expect(hours).toEqual([{ weekday: 1, hour: 11, count: 1 }]);
  });
});
