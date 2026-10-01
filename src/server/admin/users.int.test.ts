import { randomUUID } from "node:crypto";

import { beforeEach, describe, expect, it } from "vitest";

import type { Content } from "@/contracts/content";
import type { ProgressEvent } from "@/contracts/events";
import { replay } from "@/domain/reducer";
import { streak } from "@/domain/stats";
import { db } from "@/server/db/client";
import { event, invite, user } from "@/server/db/schema";
import { resetDatabase } from "@/test/db";

import { listUsers } from "./users";

const NO_CONTENT: Content = { units: [], tags: {} };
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

function eventRow(userId: string, atMs: number, kind: ProgressEvent["kind"], ref: string) {
  return {
    id: randomUUID(),
    userId,
    at: new Date(atMs),
    offsetMin: OFFSET,
    kind,
    ref,
    data: kind === "time" ? { ms: 60_000 } : {},
  } as typeof event.$inferInsert;
}

function timeEvent(atMs: number, offsetMin: number): ProgressEvent {
  return {
    id: randomUUID(),
    at: atMs,
    offsetMin,
    kind: "time",
    ref: "session",
    data: { ms: 60_000 },
  };
}

async function seedTime(
  userId: string,
  ats: number[],
  offsetMin = OFFSET,
): Promise<ProgressEvent[]> {
  const events = ats.map((at) => timeEvent(at, offsetMin));
  await db.insert(event).values(
    events.map((e) => ({
      id: e.id,
      userId,
      at: new Date(e.at),
      offsetMin: e.offsetMin,
      kind: e.kind,
      ref: e.ref,
      data: e.data,
    })),
  );
  return events;
}

async function byId(now = NOW) {
  return new Map((await listUsers(now)).map((u) => [u.id, u]));
}

// Seeds time events for a new user and returns the domain's streak and days active for them.
async function seedAndReplay(id: string, ats: number[], offsetMin: number, now: Date) {
  await addUser(id);
  const state = replay(await seedTime(id, ats, offsetMin), NO_CONTENT);
  return {
    streak: streak(state, now.getTime(), offsetMin),
    daysActive: Object.keys(state.days).length,
  };
}

describe("listUsers", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("gives the domain's streak and days active for runs of practice days at +2 h", async () => {
    const shapes: Record<string, number[]> = {
      // Unbroken, ends today. The 01:30 event on calendar day -2 belongs to app day -3
      // and extends the run to four days.
      "ends-today": [local(0, 12), local(-1, 12), local(-2, 12), local(-2, 1, 30)],
      "ends-yesterday": [local(-1, 12), local(-2, 12)],
      "broken-but-alive": [
        local(0, 12),
        local(-1, 12),
        local(-3, 12),
        local(-4, 12),
        local(-5, 12),
      ],
      "dead-streak": [local(-2, 12), local(-3, 12), local(-5, 12)],
    };
    const expected: Record<string, number> = {
      "ends-today": 4,
      "ends-yesterday": 2,
      "broken-but-alive": 2,
      "dead-streak": 0,
    };

    const domain = new Map<string, { streak: number; daysActive: number }>();
    for (const [id, ats] of Object.entries(shapes)) {
      domain.set(id, await seedAndReplay(id, ats, OFFSET, NOW));
    }

    const rows = await byId();
    for (const id of Object.keys(shapes)) {
      const row = rows.get(id);
      expect({ streak: row?.streak, daysActive: row?.daysActive }).toEqual(domain.get(id));
      expect(row?.streak).toBe(expected[id]);
    }
  });

  it("gives the domain's streak for a user at a negative offset", async () => {
    const offset = -300;
    // 20:00 local on 2026-03-10 at -5 h; the app's day is 2026-03-10.
    const now = new Date(Date.UTC(2026, 2, 11, 1, 0));
    const ats = [local(0, 12, 0, offset), local(-1, 12, 0, offset), local(-2, 12, 0, offset)];
    const expected = await seedAndReplay("west", ats, offset, now);
    expect(expected.streak).toBe(3);
    const row = (await byId(now)).get("west");
    expect({ streak: row?.streak, daysActive: row?.daysActive }).toEqual(expected);
  });

  it("gives the domain's streak between midnight and 4 am, when yesterday is still today", async () => {
    // 02:00 local on 2026-03-11; the app's day is still 2026-03-10.
    const now = new Date(Date.UTC(2026, 2, 11, 0, 0));
    const ats = [local(0, 12), local(-1, 12), local(-2, 12)];
    const expected = await seedAndReplay("night", ats, OFFSET, now);
    expect(expected.streak).toBe(3);
    // Practice at 01:00 local on calendar day 11 belongs to app day 10 too.
    const late = await seedAndReplay("night-late", [local(1, 1), local(-1, 12)], OFFSET, now);
    expect(late.streak).toBe(2);
    const rows = await byId(now);
    for (const [id, want] of [
      ["night", expected],
      ["night-late", late],
    ] as const) {
      expect({ streak: rows.get(id)?.streak, daysActive: rows.get(id)?.daysActive }).toEqual(want);
    }
  });

  it("gives no streak when the latest practice day is after today, as the domain does", async () => {
    // Clock ahead: practice two app days after the day of NOW.
    const ats = [local(2, 12), local(1, 12)];
    const expected = await seedAndReplay("ahead", ats, OFFSET, NOW);
    expect(expected.streak).toBe(0);
    expect((await byId()).get("ahead")?.streak).toBe(0);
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
