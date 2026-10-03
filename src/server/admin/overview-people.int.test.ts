import { randomUUID } from "node:crypto";

import { beforeEach, describe, expect, it } from "vitest";

import { db } from "@/server/db/client";
import { event, invite, user } from "@/server/db/schema";
import { resetDatabase } from "@/test/db";

import { newestInvites, peopleOverview } from "./overview-people";

// 21:00 local on 2026-03-10 at -5 h (offset_min -300); the app's today is 2026-03-10.
// At -5 h an app day starts at 09:00 UTC (04:00 local).
const NOW = new Date(Date.UTC(2026, 2, 11, 2, 0));

async function addUser(id: string, createdAt: Date) {
  await db.insert(user).values({ id, name: id, email: `${id}@example.com`, createdAt });
}

describe("peopleOverview", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("gives zeros and 14 zero totals for an empty database", async () => {
    expect(await peopleOverview(NOW)).toEqual({
      total: 0,
      joinedThisWeek: 0,
      running: Array<number>(14).fill(0),
    });
  });

  it("reads each creation day at the latest event's offset with the 4 am rollover", async () => {
    // The only event sets today's offset to -300.
    await addUser("h", new Date(Date.UTC(2026, 0, 1)));
    await db.insert(event).values({
      id: randomUUID(),
      userId: "h",
      at: new Date(Date.UTC(2026, 2, 11, 1, 30)),
      offsetMin: -300,
      kind: "time",
      ref: "session",
      data: { ms: 1 },
    } as typeof event.$inferInsert);
    // app day = (UTC time - 9 h) as a date. The window is 02-25 .. 03-10; this week is 03-04 ..
    await addUser("u1", new Date(Date.UTC(2026, 1, 25, 8, 59))); // 02-24, before the window
    await addUser("u2", new Date(Date.UTC(2026, 1, 26, 8, 59))); // 02-25, first window day
    await addUser("u3", new Date(Date.UTC(2026, 1, 26, 9, 0))); // 02-26
    await addUser("u4", new Date(Date.UTC(2026, 2, 4, 8, 59))); // 03-03: 03:59 local on 03-04
    await addUser("u5", new Date(Date.UTC(2026, 2, 4, 9, 0))); // 03-04: 04:00 local, this week
    await addUser("u6", new Date(Date.UTC(2026, 2, 11, 1, 0))); // 03-10: after midnight UTC

    // total: h, u1..u6 = 7. This week (03-04 .. 03-10): u5, u6 = 2.
    // Running, oldest first: 02-25 = h,u1,u2 = 3; 02-26 +u3 = 4 (stays 4 through 03-02);
    // 03-03 +u4 = 5; 03-04 +u5 = 6 (stays 6 through 03-09); 03-10 +u6 = 7.
    expect(await peopleOverview(NOW)).toEqual({
      total: 7,
      joinedThisWeek: 2,
      running: [3, 4, 4, 4, 4, 4, 5, 6, 6, 6, 6, 6, 6, 7],
    });
  });

  it("uses offset 0 for an empty log", async () => {
    // Empty log: today 2026-03-10 at 10:00 UTC. 03:59 UTC on 03-10 is app day 03-09;
    // 04:00 UTC is app day 03-10 -> total 2, this week 2, running ends 1 then 2.
    const now = new Date(Date.UTC(2026, 2, 10, 10, 0));
    await addUser("x", new Date(Date.UTC(2026, 2, 10, 3, 59)));
    await addUser("y", new Date(Date.UTC(2026, 2, 10, 4, 0)));
    const out = await peopleOverview(now);
    expect(out.total).toBe(2);
    expect(out.joinedThisWeek).toBe(2);
    expect(out.running.slice(-2)).toEqual([1, 2]);
  });
});

describe("newestInvites", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  const add = (code: string, hour: number, revoked = false) =>
    db.insert(invite).values({
      code,
      label: `label ${code}`,
      maxUses: 5,
      uses: hour,
      createdAt: new Date(Date.UTC(2026, 2, 10, hour)),
      revokedAt: revoked ? new Date(Date.UTC(2026, 2, 11)) : null,
    });

  it("gives an empty list without invites", async () => {
    expect(await newestInvites()).toEqual([]);
  });

  it("gives the newest four, newest first", async () => {
    for (const h of [1, 2, 3, 4, 5]) await add(`c${h}`, h);
    expect(await newestInvites()).toEqual([
      { id: "c5", label: "label c5", uses: 5, maxUses: 5 },
      { id: "c4", label: "label c4", uses: 4, maxUses: 5 },
      { id: "c3", label: "label c3", uses: 3, maxUses: 5 },
      { id: "c2", label: "label c2", uses: 2, maxUses: 5 },
    ]);
  });

  it("leaves out a revoked invite even when it is the newest", async () => {
    for (const h of [1, 2, 3, 4]) await add(`c${h}`, h);
    await add("c9", 9, true);
    expect((await newestInvites()).map((i) => i.id)).toEqual(["c4", "c3", "c2", "c1"]);
  });
});
