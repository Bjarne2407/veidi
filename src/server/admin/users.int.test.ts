import { randomUUID } from "node:crypto";

import { beforeEach, describe, expect, it } from "vitest";

import type { ProgressEvent } from "@/contracts/events";
import { db } from "@/server/db/client";
import { event, invite, user } from "@/server/db/schema";
import { resetDatabase } from "@/test/db";

import { listUsers } from "./users";

const OFFSET = 120;
// 12:00 local on 2026-03-10; the app's day is 2026-03-10.
const NOW = new Date(Date.UTC(2026, 2, 10, 10, 0));

// A moment on local calendar day 2026-03-(10 + day) at hour:minute, at OFFSET.
function local(day: number, hour: number, minute = 0, offsetMin = OFFSET): number {
  return Date.UTC(2026, 2, 10 + day, hour, minute) - offsetMin * 60_000;
}

async function addUser(id: string, extra: Partial<typeof user.$inferInsert> = {}): Promise<void> {
  await db.insert(user).values({ id, name: id, email: `${id}@example.com`, ...extra });
}

function eventRow(
  userId: string,
  atMs: number,
  kind: ProgressEvent["kind"],
  ref: string,
  data: Record<string, unknown> = kind === "time" ? { ms: 60_000 } : {},
) {
  return {
    id: randomUUID(),
    userId,
    at: new Date(atMs),
    offsetMin: OFFSET,
    kind,
    ref,
    data,
  } as typeof event.$inferInsert;
}

// Time events of `ms` each (the 3 minutes that earn a streak day, unless a test says otherwise).
async function seedTime(userId: string, ats: number[], offsetMin = OFFSET, ms = 180_000) {
  await db.insert(event).values(
    ats.map((at) => ({
      ...eventRow(userId, at, "time", "session", { ms }),
      offsetMin,
    })),
  );
}

// The 30 strip cells ending 2026-03-10 for a person who joined before the strip: zeros, except
// the given days (day of month in March) with [minutes, answers].
function fullStrip(filled: Record<number, [number, number]> = {}) {
  return Array.from({ length: 30 }, (_, i) => {
    const date = new Date(Date.UTC(2026, 2, 10 - 29 + i));
    const [minutes, answers] = filled[date.getUTCMonth() === 2 ? date.getUTCDate() : 0] ?? [0, 0];
    return { day: date.toISOString().slice(0, 10), minutes, answers };
  });
}

async function byId(now = NOW) {
  return new Map((await listUsers(now)).map((u) => [u.id, u]));
}

describe("listUsers", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("counts the streak and days active for runs of practice days at +2 h", async () => {
    const shapes: Record<string, { ats: number[]; streak: number; daysActive: number }> = {
      // Unbroken, ends today. The 01:30 event on calendar day -2 belongs to app day -3
      // and extends the run to four days: -3, -2, -1, 0.
      "ends-today": {
        ats: [local(0, 12), local(-1, 12), local(-2, 12), local(-2, 1, 30)],
        streak: 4,
        daysActive: 4,
      },
      // Days -1 and -2, today not yet.
      "ends-yesterday": { ats: [local(-1, 12), local(-2, 12)], streak: 2, daysActive: 2 },
      // Days 0 and -1, a gap on -2, then older days that do not count.
      "broken-but-alive": {
        ats: [local(0, 12), local(-1, 12), local(-3, 12), local(-4, 12), local(-5, 12)],
        streak: 2,
        daysActive: 5,
      },
      // The last day is -2, two days back: dead.
      "dead-streak": {
        ats: [local(-2, 12), local(-3, 12), local(-5, 12)],
        streak: 0,
        daysActive: 3,
      },
    };
    for (const [id, shape] of Object.entries(shapes)) {
      await addUser(id);
      await seedTime(id, shape.ats);
    }

    const rows = await byId();
    for (const [id, shape] of Object.entries(shapes)) {
      expect({ id, streak: rows.get(id)?.streak, daysActive: rows.get(id)?.daysActive }).toEqual({
        id,
        streak: shape.streak,
        daysActive: shape.daysActive,
      });
    }
  });

  it("counts the streak for a user at a negative offset", async () => {
    const offset = -300;
    // 20:00 local on 2026-03-10 at -5 h; the app's day is 2026-03-10.
    const now = new Date(Date.UTC(2026, 2, 11, 1, 0));
    await addUser("west");
    await seedTime(
      "west",
      [local(0, 12, 0, offset), local(-1, 12, 0, offset), local(-2, 12, 0, offset)],
      offset,
    );
    const row = (await byId(now)).get("west");
    expect({ streak: row?.streak, daysActive: row?.daysActive }).toEqual({
      streak: 3,
      daysActive: 3,
    });
  });

  it("counts the streak between midnight and 4 am, when yesterday is still today", async () => {
    // 02:00 local on 2026-03-11; the app's day is still 2026-03-10.
    const now = new Date(Date.UTC(2026, 2, 11, 0, 0));
    await addUser("night");
    await seedTime("night", [local(0, 12), local(-1, 12), local(-2, 12)]);
    // Practice at 01:00 local on calendar day 11 belongs to app day 10 too: days 10 and 9.
    await addUser("night-late");
    await seedTime("night-late", [local(1, 1), local(-1, 12)]);
    const rows = await byId(now);
    expect(rows.get("night")?.streak).toBe(3);
    expect(rows.get("night-late")?.streak).toBe(2);
  });

  it("gives no streak when the only practice is after now, a client clock running ahead", async () => {
    // Practice two and one app days after the day of NOW.
    await addUser("ahead");
    await seedTime("ahead", [local(2, 12), local(1, 12)]);
    const row = (await byId()).get("ahead");
    expect(row?.streak).toBe(0);
    expect(row?.lastActiveDay).toBeNull();
    expect(row?.daysSinceActive).toBeNull();
  });

  it("leaves events after now out of the strip, streak and last active day", async () => {
    await addUser("clock", { createdAt: new Date(Date.UTC(2026, 1, 1)) });
    await seedTime("clock", [local(-1, 12), local(1, 12)]);
    await db.insert(event).values(eventRow("clock", local(1, 12), "answer", "c01-1-01"));
    const row = (await byId()).get("clock");
    // Yesterday (03-09) is the last counted day: streak 1, one day ago, not negative.
    expect(row?.streak).toBe(1);
    expect(row?.lastActiveDay).toBe("2026-03-09");
    expect(row?.daysSinceActive).toBe(1);
    // The answer after now is not counted, and the last event is the one yesterday.
    expect(row?.answers).toBe(0);
    expect(row?.lastActiveAt).toBe(new Date(local(-1, 12)).toISOString());
    expect(row?.days).toEqual(fullStrip({ 9: [3, 0] }));
  });

  it("measures streaks against the one today, clamping a person whose offset is ahead of it", async () => {
    const now = new Date(Date.UTC(2026, 2, 10, 3, 0));
    // -5 h: 22:50 local on 03-09, the newest event in the log, so today is 2026-03-09.
    await addUser("west");
    await seedTime("west", [Date.UTC(2026, 2, 10, 2, 50)], -300);
    // +3 h: 05:30 local on 03-10 is app day 03-10, a day after today. Their run is 03-08 to 03-10.
    await addUser("east", { createdAt: new Date(Date.UTC(2026, 1, 1)) });
    await seedTime(
      "east",
      [Date.UTC(2026, 2, 10, 2, 30), local(-1, 12, 0, 180), local(-2, 12, 0, 180)],
      180,
    );
    const rows = await byId(now);
    expect(rows.get("west")?.streak).toBe(1);
    const east = rows.get("east");
    expect(east).toMatchObject({ streak: 3, daysSinceActive: 0, lastActiveDay: "2026-03-09" });
    // 03-10 is not on the strip, which ends on today.
    expect(east?.days.at(-1)).toEqual({ day: "2026-03-09", minutes: 3, answers: 0 });
  });

  it("counts a streak day from exactly 180,000 ms, not from 179,999 or one minute", async () => {
    await addUser("edge", { createdAt: new Date(Date.UTC(2026, 1, 1)) });
    await seedTime("edge", [local(-2, 12)], OFFSET, 60_000);
    await seedTime("edge", [local(-1, 12)], OFFSET, 179_999);
    await seedTime("edge", [local(0, 11)], OFFSET, 180_000);
    const row = (await byId()).get("edge");
    // Only today (180,000 ms) earns a day, and yesterday did not, so the run is 1 long.
    expect(row?.streak).toBe(1);
    // 60,000 ms is 1 minute, 179,999 ms rounds up to 3, 180,000 ms is 3.
    expect(row?.days.slice(-3).map((d) => d?.minutes)).toEqual([1, 3, 3]);
  });

  it("bounds one huge time slice at one hour", async () => {
    await addUser("huge", { createdAt: new Date(Date.UTC(2026, 1, 1)) });
    await seedTime("huge", [local(0, 9)], OFFSET, 200_000_000_000_000);
    const row = (await byId()).get("huge");
    // 3,600,000 ms is 60 minutes, which is also more than the 180,000 ms a streak day needs.
    expect(row?.days).toEqual(fullStrip({ 10: [60, 0] }));
    expect(row?.streak).toBe(1);
  });

  it("builds the 30-day strip from the day the account was created", async () => {
    // 12:00 UTC is 14:00 local, app day 2026-03-05: today minus 5.
    await addUser("strip", { createdAt: new Date(Date.UTC(2026, 2, 5, 12)) });
    await db.insert(event).values([
      // The day before creation (03-04): not in the strip.
      eventRow("strip", local(-6, 12), "answer", "c01-1-01"),
      eventRow("strip", local(-6, 12, 1), "time", "session", { ms: 60_000 }),
      // 03-06: two sessions, 60,000 + 70,000 = 130,000 ms, 2.17 rounded up to 3 minutes.
      eventRow("strip", local(-4, 9), "time", "session", { ms: 60_000 }),
      eventRow("strip", local(-4, 15), "time", "session", { ms: 70_000 }),
      // 03:59 on calendar day 03-07 is before the 4 am rollover: an answer on 03-06.
      eventRow("strip", local(-3, 3, 59), "answer", "c01-1-02"),
      // 04:00 is already 03-07.
      eventRow("strip", local(-3, 4), "answer", "c01-1-03"),
      // Today: 1 ms is 1 minute.
      eventRow("strip", local(0, 9), "time", "session", { ms: 1 }),
    ]);
    const row = (await byId()).get("strip");
    const cell = (day: string, minutes: number, answers: number) => ({ day, minutes, answers });
    expect(row?.days).toHaveLength(30);
    expect(row?.days.slice(0, 24)).toEqual(Array.from({ length: 24 }, () => null));
    expect(row?.days.slice(24)).toEqual([
      cell("2026-03-05", 0, 0),
      cell("2026-03-06", 3, 1),
      cell("2026-03-07", 0, 1),
      cell("2026-03-08", 0, 0),
      cell("2026-03-09", 0, 0),
      cell("2026-03-10", 1, 0),
    ]);
    expect(row?.lastActiveDay).toBe("2026-03-10");
    expect(row?.daysSinceActive).toBe(0);
    // Created at 03:30 local on 03-06 is still app day 03-05; at 04:00 local it is 03-06.
    await addUser("before-4", { createdAt: new Date(Date.UTC(2026, 2, 6, 1, 30)) });
    await addUser("at-4", { createdAt: new Date(Date.UTC(2026, 2, 6, 2, 0)) });
    const rows = await byId();
    const lead = (id: string) =>
      rows
        .get(id)
        ?.days.slice(23, 26)
        .map((d) => d?.day ?? null);
    expect(lead("before-4")).toEqual([null, "2026-03-05", "2026-03-06"]);
    expect(lead("at-4")).toEqual([null, null, "2026-03-06"]);
  });

  it("gives a person without events zero cells from the creation day and no last event day", async () => {
    await addUser("quiet", { createdAt: new Date(Date.UTC(2026, 2, 5, 12)) });
    // Someone's event sets the offset of today.
    await addUser("other");
    await seedTime("other", [local(0, 9)]);
    const row = (await byId()).get("quiet");
    expect(row?.days.slice(0, 24)).toEqual(Array.from({ length: 24 }, () => null));
    expect(row?.days.slice(24)).toEqual(
      ["05", "06", "07", "08", "09", "10"].map((d) => ({
        day: `2026-03-${d}`,
        minutes: 0,
        answers: 0,
      })),
    );
    expect(row?.lastActiveDay).toBeNull();
    expect(row?.daysSinceActive).toBeNull();
  });

  it("counts a day for any event but only practice time keeps the streak", async () => {
    await addUser("u");
    await db
      .insert(event)
      .values([
        eventRow("u", local(0, 12), "answer", "c01-1-01"),
        eventRow("u", local(-1, 12), "answer", "c01-1-01"),
        eventRow("u", local(-3, 12), "time", "session"),
      ]);
    const row = (await byId()).get("u");
    expect(row?.daysActive).toBe(3);
    expect(row?.streak).toBe(0);
  });

  it("shows guest and saved, invite label, banned and the progress numbers", async () => {
    await db.insert(invite).values({ code: "code-1", label: "Anna from work", maxUses: 3 });
    await addUser("saved", { inviteCode: "code-1", createdAt: new Date(Date.UTC(2026, 1, 1)) });
    await addUser("guest", {
      isAnonymous: true,
      email: "temp@guest.invalid",
      createdAt: new Date(Date.UTC(2026, 1, 2)),
      banned: true,
    });
    await db
      .insert(event)
      .values([
        eventRow("saved", local(-2, 9), "lesson", "u01-1"),
        eventRow("saved", local(-1, 9), "lesson", "u03-2"),
        eventRow("saved", local(-1, 10), "lesson", "u02-1"),
        eventRow("saved", local(0, 9), "answer", "c01-1-01"),
        eventRow("saved", local(0, 9, 1), "answer", "c01-1-02"),
        eventRow("saved", local(0, 9, 2), "sound", "s:length"),
      ]);

    const rows = await byId();
    expect(rows.get("saved")).toEqual({
      id: "saved",
      label: "Anna from work",
      email: "saved@example.com",
      isGuest: false,
      joinedAt: "2026-02-01T00:00:00.000Z",
      lastActiveAt: new Date(local(0, 9, 2)).toISOString(),
      streak: 0,
      daysActive: 3,
      answers: 2,
      currentUnit: 3,
      isBanned: false,
      // Today (03-10) has two answers; the sound and the lessons add no minutes or answers.
      days: fullStrip({ 10: [0, 2] }),
      lastActiveDay: "2026-03-10",
      daysSinceActive: 0,
    });
    expect(rows.get("guest")).toMatchObject({
      label: null,
      email: null,
      isGuest: true,
      isBanned: true,
    });
  });

  it("ignores a lesson ref with an oversized unit number instead of failing the list", async () => {
    await addUser("hostile");
    await db
      .insert(event)
      .values([
        eventRow("hostile", local(-1, 9), "lesson", "u02-1"),
        eventRow("hostile", local(0, 9), "lesson", "u99999999999-1"),
      ]);
    const row = (await byId()).get("hostile");
    expect(row?.currentUnit).toBe(2);
  });

  it("gives a user with no events nulls and zeros", async () => {
    await addUser("quiet");
    expect((await byId()).get("quiet")).toMatchObject({
      lastActiveAt: null,
      streak: 0,
      daysActive: 0,
      answers: 0,
      currentUnit: null,
      isBanned: false,
    });
  });

  it("lists the newest joined first", async () => {
    await addUser("old", { createdAt: new Date(Date.UTC(2026, 0, 1)) });
    await addUser("new", { createdAt: new Date(Date.UTC(2026, 2, 1)) });
    await addUser("mid", { createdAt: new Date(Date.UTC(2026, 1, 1)) });
    expect((await listUsers(NOW)).map((u) => u.id)).toEqual(["new", "mid", "old"]);
  });
});
