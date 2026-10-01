import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { v7 as uuidv7 } from "uuid";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import * as schema from "@/server/db/schema";
import { event, session, user } from "@/server/db/schema";
import { env } from "@/server/env";
import { resetDatabase } from "@/test/db";

import { findAccountsToDelete, findAccountsToWarn, findStaleGuests } from "./retention";

const CUTOFF = new Date("2026-03-01T00:00:00.000Z");
const WARNED_BEFORE = new Date("2026-03-15T00:00:00.000Z");
const LONG_AGO = new Date("2025-01-01T00:00:00.000Z");
const ALL = 100;

const plus = (date: Date, ms: number) => new Date(date.getTime() + ms);
const ids = (rows: { id: string }[]) => rows.map((row) => row.id);

// The rules must not depend on the connection's TimeZone: Better Auth's
// columns are timestamps without a zone. One client per zone, each recording
// its SQL.
const ZONES = ["UTC", "Pacific/Auckland", "America/Los_Angeles"];
const queries: string[] = [];
const pools: Pool[] = [];

function connectIn(zone: string) {
  const client = new Pool({ connectionString: env.DATABASE_URL, options: `-c TimeZone=${zone}` });
  pools.push(client);
  return drizzle({
    client,
    schema,
    logger: { logQuery: (query: string) => void queries.push(query) },
  });
}

afterAll(async () => {
  await Promise.all(pools.map((client) => client.end()));
});

interface Seed {
  id: string;
  isAnonymous?: boolean | null;
  createdAt: Date;
  sessionAt?: Date;
  eventAt?: Date;
  warnedAt?: Date;
  // The last login, which outlives its session row.
  seenAt?: Date;
}

describe.each(ZONES)("retention candidates on a %s connection", (zone) => {
  const database = connectIn(zone);

  async function seed(person: Seed) {
    const { id, isAnonymous = false, createdAt, sessionAt, eventAt, warnedAt, seenAt } = person;
    await database.insert(user).values({
      id,
      name: id,
      email: `${id}@example.com`,
      isAnonymous,
      createdAt,
      retentionWarnedAt: warnedAt,
      lastSeenAt: seenAt,
    });
    if (sessionAt) {
      await database.insert(session).values({
        id: `s-${id}`,
        token: `t-${id}`,
        userId: id,
        expiresAt: plus(sessionAt, 1000),
        createdAt,
        updatedAt: sessionAt,
      });
    }
    if (eventAt) {
      await database.insert(event).values({
        id: uuidv7(),
        userId: id,
        at: eventAt,
        offsetMin: 180,
        kind: "lesson",
        ref: "u01-l1",
        data: {},
      });
    }
  }

  const guests = async () => ids(await findStaleGuests(database, CUTOFF, ALL));
  const toWarn = async () => ids(await findAccountsToWarn(database, CUTOFF, ALL));
  const toDelete = async () =>
    ids(
      await findAccountsToDelete(
        database,
        { inactiveSince: CUTOFF, warnedBefore: WARNED_BEFORE },
        ALL,
      ),
    );

  beforeEach(resetDatabase);

  it("runs in the zone under test and stores sign-up as UTC wall time", async () => {
    await seed({ id: "g", isAnonymous: true, createdAt: CUTOFF });

    const shown = await database.execute<{ zone: string; stored: string }>(
      sql`select current_setting('TimeZone') as zone, ${user.createdAt}::text as stored from ${user}`,
    );

    expect(shown.rows).toEqual([{ zone, stored: "2026-03-01 00:00:00" }]);
  });

  it("finds a guest who signed up at or before the cutoff and never came back", async () => {
    await seed({ id: "before", isAnonymous: true, createdAt: plus(CUTOFF, -1) });
    await seed({ id: "at", isAnonymous: true, createdAt: CUTOFF });
    await seed({ id: "after", isAnonymous: true, createdAt: plus(CUTOFF, 1) });

    expect(await guests()).toEqual(["before", "at"]);
  });

  it("counts a guest's newest session as activity", async () => {
    await seed({
      id: "before",
      isAnonymous: true,
      createdAt: LONG_AGO,
      sessionAt: plus(CUTOFF, -1),
    });
    await seed({ id: "at", isAnonymous: true, createdAt: LONG_AGO, sessionAt: CUTOFF });
    await seed({ id: "after", isAnonymous: true, createdAt: LONG_AGO, sessionAt: plus(CUTOFF, 1) });

    expect(await guests()).toEqual(["before", "at"]);
  });

  it("counts a guest's newest event as activity", async () => {
    await seed({ id: "before", isAnonymous: true, createdAt: LONG_AGO, eventAt: plus(CUTOFF, -1) });
    await seed({ id: "at", isAnonymous: true, createdAt: LONG_AGO, eventAt: CUTOFF });
    await seed({ id: "after", isAnonymous: true, createdAt: LONG_AGO, eventAt: plus(CUTOFF, 1) });

    expect(await guests()).toEqual(["before", "at"]);
  });

  it("reports the latest of sign-up, login, session and event as the last activity", async () => {
    const newest = plus(CUTOFF, -1000);
    const older = plus(CUTOFF, -5000);
    const guest = { isAnonymous: true, createdAt: LONG_AGO };
    await seed({ id: "a-signup", isAnonymous: true, createdAt: newest });
    await seed({ id: "b-session", ...guest, sessionAt: newest, eventAt: older, seenAt: older });
    await seed({ id: "c-event", ...guest, sessionAt: older, eventAt: newest, seenAt: older });
    await seed({ id: "d-login", ...guest, sessionAt: older, eventAt: older, seenAt: newest });

    expect(await findStaleGuests(database, CUTOFF, ALL)).toEqual([
      { id: "a-signup", lastActivity: newest },
      { id: "b-session", lastActivity: newest },
      { id: "c-event", lastActivity: newest },
      { id: "d-login", lastActivity: newest },
    ]);
  });

  it("takes the newest of several sessions and events, and only the user's own", async () => {
    await seed({ id: "stale", isAnonymous: true, createdAt: LONG_AGO, sessionAt: LONG_AGO });
    await seed({ id: "fresh", isAnonymous: true, createdAt: LONG_AGO, eventAt: LONG_AGO });
    await seed({ id: "other", createdAt: plus(CUTOFF, 1), sessionAt: plus(CUTOFF, 1) });
    await database.insert(event).values({
      id: uuidv7(),
      userId: "fresh",
      at: plus(CUTOFF, 1),
      offsetMin: 0,
      kind: "lesson",
      ref: "u01-l2",
      data: {},
    });

    expect(await guests()).toEqual(["stale"]);
  });

  it("keeps guests out of the account rules and accounts out of the guest rule", async () => {
    await seed({ id: "guest", isAnonymous: true, createdAt: LONG_AGO });
    await seed({ id: "guest-warned", isAnonymous: true, createdAt: LONG_AGO, warnedAt: LONG_AGO });
    await seed({ id: "account", isAnonymous: false, createdAt: LONG_AGO });
    await seed({ id: "account-null", isAnonymous: null, createdAt: LONG_AGO });
    await seed({ id: "account-warned", createdAt: LONG_AGO, warnedAt: LONG_AGO });

    expect(await guests()).toEqual(["guest", "guest-warned"]);
    expect(await toWarn()).toEqual(["account", "account-null"]);
    expect(await toDelete()).toEqual(["account-warned"]);
  });

  it("warns an account whose last activity is at or before the cutoff", async () => {
    await seed({ id: "a-signup-before", createdAt: plus(CUTOFF, -3) });
    await seed({ id: "b-session-before", createdAt: LONG_AGO, sessionAt: plus(CUTOFF, -2) });
    await seed({ id: "c-event-before", createdAt: LONG_AGO, eventAt: plus(CUTOFF, -1) });
    await seed({ id: "d-signup-at", createdAt: CUTOFF });
    await seed({ id: "e-session-at", createdAt: LONG_AGO, sessionAt: CUTOFF });
    await seed({ id: "f-event-at", createdAt: LONG_AGO, eventAt: CUTOFF });
    await seed({ id: "signup-after", createdAt: plus(CUTOFF, 1) });
    await seed({ id: "session-after", createdAt: LONG_AGO, sessionAt: plus(CUTOFF, 1) });
    await seed({ id: "event-after", createdAt: LONG_AGO, eventAt: plus(CUTOFF, 1) });

    const row = (id: string, lastActivity: Date) => ({
      id,
      email: `${id}@example.com`,
      lastActivity,
      retentionWarnedAt: null,
    });
    expect(await findAccountsToWarn(database, CUTOFF, ALL)).toEqual([
      row("a-signup-before", plus(CUTOFF, -3)),
      row("b-session-before", plus(CUTOFF, -2)),
      row("c-event-before", plus(CUTOFF, -1)),
      row("d-signup-at", CUTOFF),
      row("e-session-at", CUTOFF),
      row("f-event-at", CUTOFF),
    ]);
  });

  it("does not warn twice, and warns again once the account was active after the warning", async () => {
    const active = plus(CUTOFF, -1000);
    await seed({
      id: "warned-after",
      createdAt: LONG_AGO,
      eventAt: active,
      warnedAt: plus(active, 1),
    });
    await seed({ id: "warned-at", createdAt: LONG_AGO, eventAt: active, warnedAt: active });
    await seed({
      id: "back-event",
      createdAt: LONG_AGO,
      eventAt: active,
      warnedAt: plus(active, -1),
    });
    await seed({
      id: "back-session",
      createdAt: LONG_AGO,
      sessionAt: active,
      warnedAt: plus(active, -1),
    });

    const warn = await findAccountsToWarn(database, CUTOFF, ALL);
    expect(ids(warn).toSorted()).toEqual(["back-event", "back-session"]);
    expect(warn.map((row) => row.retentionWarnedAt)).toEqual([plus(active, -1), plus(active, -1)]);
    expect((await toDelete()).toSorted()).toEqual(["warned-after", "warned-at"]);
  });

  it("deletes a warned account whose last activity is at or before the cutoff", async () => {
    await seed({ id: "a-before", createdAt: plus(CUTOFF, -1), warnedAt: CUTOFF });
    await seed({ id: "b-session-at", createdAt: LONG_AGO, sessionAt: CUTOFF, warnedAt: CUTOFF });
    await seed({ id: "c-event-at", createdAt: LONG_AGO, eventAt: CUTOFF, warnedAt: CUTOFF });
    await seed({ id: "after", createdAt: plus(CUTOFF, 1), warnedAt: plus(CUTOFF, 1) });
    await seed({ id: "never-warned", createdAt: LONG_AGO });

    expect(
      await findAccountsToDelete(
        database,
        { inactiveSince: CUTOFF, warnedBefore: WARNED_BEFORE },
        ALL,
      ),
    ).toEqual([
      { id: "a-before", lastActivity: plus(CUTOFF, -1), retentionWarnedAt: CUTOFF },
      { id: "b-session-at", lastActivity: CUTOFF, retentionWarnedAt: CUTOFF },
      { id: "c-event-at", lastActivity: CUTOFF, retentionWarnedAt: CUTOFF },
    ]);
  });

  it("deletes only when the warning is at or before its own cutoff", async () => {
    await seed({ id: "before", createdAt: LONG_AGO, warnedAt: plus(WARNED_BEFORE, -1) });
    await seed({ id: "at", createdAt: LONG_AGO, warnedAt: WARNED_BEFORE });
    await seed({ id: "after", createdAt: LONG_AGO, warnedAt: plus(WARNED_BEFORE, 1) });

    expect((await toDelete()).toSorted()).toEqual(["at", "before"]);
    expect(await toWarn()).toEqual([]);
  });

  it("counts the last login as activity, with no session row left", async () => {
    const guest = { isAnonymous: true, createdAt: LONG_AGO };
    await seed({ id: "g-before", ...guest, seenAt: plus(CUTOFF, -1) });
    await seed({ id: "g-at", ...guest, seenAt: CUTOFF });
    await seed({ id: "g-after", ...guest, seenAt: plus(CUTOFF, 1) });
    await seed({ id: "w-before", createdAt: LONG_AGO, seenAt: plus(CUTOFF, -1) });
    await seed({ id: "w-at", createdAt: LONG_AGO, seenAt: CUTOFF });
    await seed({ id: "w-after", createdAt: LONG_AGO, seenAt: plus(CUTOFF, 1) });
    const warned = { createdAt: LONG_AGO, warnedAt: WARNED_BEFORE };
    await seed({ id: "d-before", ...warned, seenAt: plus(CUTOFF, -1) });
    await seed({ id: "d-at", ...warned, seenAt: CUTOFF });
    await seed({ id: "d-after", ...warned, seenAt: plus(CUTOFF, 1) });

    expect(await database.select().from(session)).toEqual([]);
    expect(await findStaleGuests(database, CUTOFF, ALL)).toEqual([
      { id: "g-before", lastActivity: plus(CUTOFF, -1) },
      { id: "g-at", lastActivity: CUTOFF },
    ]);
    expect(await toWarn()).toEqual(["w-before", "w-at"]);
    expect(await toDelete()).toEqual(["d-before", "d-at"]);
  });

  it("voids a warning for a login after it, not for one at or before it", async () => {
    const warnedAt = plus(CUTOFF, -1000);
    await seed({ id: "login-before", createdAt: LONG_AGO, warnedAt, seenAt: plus(warnedAt, -1) });
    await seed({ id: "login-at", createdAt: LONG_AGO, warnedAt, seenAt: warnedAt });
    await seed({ id: "login-after", createdAt: LONG_AGO, warnedAt, seenAt: plus(warnedAt, 1) });

    expect(await toDelete()).toEqual(["login-before", "login-at"]);
    expect(await toWarn()).toEqual(["login-after"]);
  });

  it("returns at most the batch size, longest inactive first, in one statement each", async () => {
    await seed({ id: "g3", isAnonymous: true, createdAt: plus(LONG_AGO, 3) });
    await seed({ id: "g1", isAnonymous: true, createdAt: plus(LONG_AGO, 1) });
    await seed({ id: "g2", isAnonymous: true, createdAt: plus(LONG_AGO, 2) });
    await seed({ id: "w3", createdAt: plus(LONG_AGO, 3) });
    await seed({ id: "w1", createdAt: plus(LONG_AGO, 1) });
    await seed({ id: "w2", createdAt: plus(LONG_AGO, 2) });
    await seed({ id: "d3", createdAt: plus(LONG_AGO, 3), warnedAt: CUTOFF });
    await seed({ id: "d1", createdAt: plus(LONG_AGO, 1), warnedAt: CUTOFF });
    await seed({ id: "d2", createdAt: plus(LONG_AGO, 2), warnedAt: CUTOFF });
    queries.length = 0;

    const cutoffs = { inactiveSince: CUTOFF, warnedBefore: WARNED_BEFORE };
    expect(ids(await findStaleGuests(database, CUTOFF, 2))).toEqual(["g1", "g2"]);
    expect(ids(await findAccountsToWarn(database, CUTOFF, 2))).toEqual(["w1", "w2"]);
    expect(ids(await findAccountsToDelete(database, cutoffs, 2))).toEqual(["d1", "d2"]);
    expect(queries).toHaveLength(3);
    for (const query of queries) expect(query).toMatch(/^select /);
  });
});
