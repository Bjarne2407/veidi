import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { v7 as uuidv7 } from "uuid";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as schema from "@/server/db/schema";
import { account, event, invite, report, session, user, userSettings } from "@/server/db/schema";
import type * as Env from "@/server/env";
import { env } from "@/server/env";
import { resetDatabase } from "@/test/db";

import {
  RETENTION_BATCH_SIZE,
  RETENTION_MAX_BATCHES,
  retentionCutoffs,
  runRetention,
} from "./retention";

// A Brevo key whatever the machine has, and a stubbed fetch for Brevo: without
// a key nobody is warned. retention-warning.int.test.ts covers the warnings.
vi.mock("@/server/env", async (importOriginal) => {
  const actual = await importOriginal<typeof Env>();
  return { ...actual, env: { ...actual.env, BREVO_API_KEY: "xkeysib-test" } };
});

const plus = (date: Date, ms: number) => new Date(date.getTime() + ms);

// A connection away from UTC that records its SQL. retention.int.test.ts runs
// the selects in three zones; this file covers what a run leaves behind.
const queries: string[] = [];
const client = new Pool({
  connectionString: env.DATABASE_URL,
  options: "-c TimeZone=Pacific/Auckland",
});
const database = drizzle({
  client,
  schema,
  logger: { logQuery: (query: string) => void queries.push(query) },
});

afterAll(async () => {
  await client.end();
});

interface Seed {
  id: string;
  isAnonymous?: boolean;
  createdAt: Date;
  sessionAt: Date;
  eventAt: Date;
  warnedAt?: Date;
}

describe("the retention job", () => {
  const NOW = new Date("2026-10-01T12:00:00.000Z");
  const { guestInactiveSince, deleteInactiveSince, warnedBefore } = retentionCutoffs(NOW);
  const DAY = 24 * 60 * 60 * 1000;
  const NONE = {
    guestsDeleted: 0,
    accountsWarned: 0,
    warningsFailed: 0,
    accountsDeleted: 0,
    skipped: 0,
  };

  // A user with a row in every table that hangs on the user: a session, a
  // sign-in account, two events, settings and two reports.
  async function seedWithEverything(person: Seed) {
    const { id, isAnonymous = false, createdAt, sessionAt, eventAt, warnedAt } = person;
    await database.insert(user).values({
      id,
      name: id,
      email: `${id}@example.com`,
      isAnonymous,
      createdAt,
      retentionWarnedAt: warnedAt,
    });
    await database.insert(session).values({
      id: `s-${id}`,
      token: `t-${id}`,
      userId: id,
      expiresAt: plus(sessionAt, 1000),
      createdAt,
      updatedAt: sessionAt,
    });
    await database.insert(event).values(
      [createdAt, eventAt].map((at) => ({
        id: uuidv7(),
        userId: id,
        at,
        offsetMin: 180,
        kind: "lesson" as const,
        ref: "u01-l1",
        data: {},
      })),
    );
    await database.insert(account).values({
      id: `a-${id}`,
      accountId: id,
      providerId: "email-otp",
      userId: id,
      createdAt,
      updatedAt: createdAt,
    });
    await database.insert(userSettings).values({ userId: id, retention: 0.9, minutes: 10 });
    await database.insert(report).values(
      ["first", "second"].map((note) => ({
        userId: id,
        category: "bug",
        note,
        context: { path: "/learn", appVersion: "test" },
        createdAt,
      })),
    );
  }

  // Every row that belongs to a user, by table: the owner once per row.
  async function rowsByTable() {
    const owners = (rows: { userId: string }[]) => rows.map((row) => row.userId).toSorted();
    return {
      user: await database
        .select({ id: user.id, retentionWarnedAt: user.retentionWarnedAt })
        .from(user)
        .orderBy(user.id),
      session: owners(await database.select({ userId: session.userId }).from(session)),
      account: owners(await database.select({ userId: account.userId }).from(account)),
      event: owners(await database.select({ userId: event.userId }).from(event)),
      userSettings: owners(
        await database.select({ userId: userSettings.userId }).from(userSettings),
      ),
      report: owners(await database.select({ userId: report.userId }).from(report)),
    };
  }

  const LONG_BEFORE = new Date("2024-01-01T00:00:00.000Z");
  const GONE = ["due-account", "stale-guest"];

  async function seedEveryCase() {
    await database.insert(invite).values({ code: "beta", label: "Beta", uses: 1 });
    await seedWithEverything({
      id: "stale-guest",
      isAnonymous: true,
      createdAt: plus(guestInactiveSince, -10 * DAY),
      sessionAt: plus(guestInactiveSince, -DAY),
      eventAt: guestInactiveSince,
    });
    await seedWithEverything({
      id: "due-account",
      createdAt: LONG_BEFORE,
      sessionAt: plus(deleteInactiveSince, -DAY),
      eventAt: deleteInactiveSince,
      warnedAt: warnedBefore,
    });
    await database.update(user).set({ inviteCode: "beta" });

    await seedWithEverything({
      id: "fresh-guest",
      isAnonymous: true,
      createdAt: plus(NOW, -DAY),
      sessionAt: plus(NOW, -1000),
      eventAt: plus(NOW, -1000),
    });
    await seedWithEverything({
      id: "guest-inside-30-days",
      isAnonymous: true,
      createdAt: plus(guestInactiveSince, -10 * DAY),
      sessionAt: plus(guestInactiveSince, -DAY),
      eventAt: plus(guestInactiveSince, 1),
    });
    await seedWithEverything({
      id: "active-account",
      createdAt: LONG_BEFORE,
      sessionAt: plus(NOW, -DAY),
      eventAt: plus(NOW, -DAY),
    });
    await seedWithEverything({
      id: "never-warned",
      createdAt: LONG_BEFORE,
      sessionAt: plus(deleteInactiveSince, -DAY),
      eventAt: plus(deleteInactiveSince, -DAY),
    });
    await seedWithEverything({
      id: "warned-13-days-ago",
      createdAt: LONG_BEFORE,
      sessionAt: plus(deleteInactiveSince, -DAY),
      eventAt: plus(deleteInactiveSince, -DAY),
      warnedAt: plus(NOW, -13 * DAY),
    });
    await seedWithEverything({
      id: "warned-then-back",
      createdAt: LONG_BEFORE,
      sessionAt: plus(deleteInactiveSince, -DAY),
      eventAt: plus(NOW, -5 * DAY),
      warnedAt: plus(NOW, -20 * DAY),
    });
  }

  const staleGuests = (count: number) =>
    Array.from({ length: count }, (_, index) => {
      const id = `g${String(index).padStart(4, "0")}`;
      return {
        id,
        name: id,
        email: `${id}@example.com`,
        isAnonymous: true,
        // g0000 has been away longest.
        createdAt: plus(guestInactiveSince, index - count),
      };
    });

  beforeEach(async () => {
    await resetDatabase();
    vi.spyOn(console, "info").mockImplementation(() => undefined);
    vi.stubGlobal("fetch", () => Promise.resolve(new Response("{}", { status: 201 })));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("leaves no row of a stale guest or a due account, and every row of everyone else", async () => {
    await seedEveryCase();
    const before = await rowsByTable();
    const kept = (owners: string[]) => owners.filter((owner) => !GONE.includes(owner));
    // Seeded as expected: two users to delete, with rows in every table.
    expect(before.user).toHaveLength(8);
    for (const owners of [before.session, before.account, before.userSettings]) {
      expect(owners.filter((owner) => GONE.includes(owner))).toEqual(GONE);
    }
    for (const owners of [before.event, before.report]) {
      expect(owners.filter((owner) => GONE.includes(owner))).toEqual(
        GONE.flatMap((id) => [id, id]),
      );
    }

    const summary = await runRetention(database, NOW);

    expect(summary).toEqual({ ...NONE, guestsDeleted: 1, accountsWarned: 1, accountsDeleted: 1 });
    expect(await rowsByTable()).toEqual({
      // The account that was never warned is warned, and is still there.
      user: before.user
        .filter((row) => !GONE.includes(row.id))
        .map((row) => (row.id === "never-warned" ? { ...row, retentionWarnedAt: NOW } : row)),
      session: kept(before.session),
      account: kept(before.account),
      event: kept(before.event),
      userSettings: kept(before.userSettings),
      report: kept(before.report),
    });
  });

  it("keeps the invite a deleted user came through", async () => {
    await seedEveryCase();
    const before = await database.select().from(invite);

    await runRetention(database, NOW);

    expect(before).toHaveLength(1);
    expect(await database.select().from(invite)).toEqual(before);
  });

  it("deletes through the user row and the two tables that name the email, one statement each per batch", async () => {
    await seedEveryCase();
    queries.length = 0;

    await runRetention(database, NOW);

    // The warning's own write aside. The tables that hang on the user go by
    // cascade; the send counter and the pending codes have no foreign key.
    const writes = queries.filter((query) => !/^(select|update) /.test(query));
    const tables = writes.map((query) => /^delete from "(\w+)" where /.exec(query)?.[1] ?? query);
    const batch = ["begin", "user", "rate_limit", "verification", "commit"];
    expect(tables).toEqual([...batch, ...batch]);
  });

  it("does nothing a second time", async () => {
    await seedEveryCase();
    await runRetention(database, NOW);
    const after = await rowsByTable();

    expect(await runRetention(database, NOW)).toEqual(NONE);
    expect(await rowsByTable()).toEqual(after);
  });

  it("stops at the cap, longest inactive first, and takes the rest on the next run", async () => {
    const cap = RETENTION_BATCH_SIZE * RETENTION_MAX_BATCHES;
    const seeded = staleGuests(cap + 2);
    await database.insert(user).values(seeded);
    queries.length = 0;

    const first = await runRetention(database, NOW);

    expect(first).toEqual({ ...NONE, guestsDeleted: cap });
    // Three deletes per batch, however many users: them, their send counters, their pending codes.
    expect(queries.filter((query) => query.startsWith("delete "))).toHaveLength(
      3 * RETENTION_MAX_BATCHES,
    );
    expect((await rowsByTable()).user.map((row) => row.id)).toEqual(
      seeded.slice(cap).map((guest) => guest.id),
    );

    const second = await runRetention(database, NOW);

    expect(second).toEqual({ ...NONE, guestsDeleted: 2 });
    expect((await rowsByTable()).user).toEqual([]);
  });

  it("skips a candidate the rule would keep, once, and logs no personal data", async () => {
    await database
      .insert(user)
      .values(staleGuests(1).map((guest) => ({ ...guest, createdAt: NOW })));
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    // A select that hands back a full batch of the fresh guest, whatever was asked.
    let selects = 0;
    const wrongRows = Array.from({ length: RETENTION_BATCH_SIZE }, () => ({
      id: "g0000",
      lastActivity: NOW,
      retentionWarnedAt: null,
    }));
    const chain = {
      from: () => chain,
      where: () => chain,
      orderBy: () => chain,
      limit: () => Promise.resolve(wrongRows),
    };
    const lying = new Proxy(database, {
      get(target, property) {
        if (property !== "select") return Reflect.get(target, property, target) as unknown;
        return () => {
          selects += 1;
          return chain;
        };
      },
    });

    const summary = await runRetention(lying, NOW);

    expect(summary).toEqual({ ...NONE, skipped: 3 * RETENTION_BATCH_SIZE });
    // One batch per rule: a skipped row ends the rule for this run.
    expect(selects).toBe(3);
    expect(logged.mock.calls).toEqual([
      [expect.any(String), { rule: "guests", skipped: RETENTION_BATCH_SIZE }],
      [expect.any(String), { rule: "warnings", skipped: RETENTION_BATCH_SIZE }],
      [expect.any(String), { rule: "accounts", skipped: RETENTION_BATCH_SIZE }],
    ]);
    expect(console.info).not.toHaveBeenCalled();
    expect(await rowsByTable()).toMatchObject({ user: [{ id: "g0000", retentionWarnedAt: null }] });
  });
});
