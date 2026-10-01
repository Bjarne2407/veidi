import { drizzle } from "drizzle-orm/node-postgres";
import type { PgTable } from "drizzle-orm/pg-core";
import { Pool } from "pg";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GUEST_SIGN_IN_WINDOW_SECONDS } from "@/server/auth/rate-limit";
import * as schema from "@/server/db/schema";
import { rateLimit, user, verification } from "@/server/db/schema";
import { env } from "@/server/env";
import { resetDatabase } from "@/test/db";

import { retentionCutoffs, runScheduledRetention } from "./retention";

// A connection away from UTC: `expires_at` is a timestamp without a zone
// holding UTC, and the comparison must not depend on the session's zone.
const client = new Pool({
  connectionString: env.DATABASE_URL,
  options: "-c TimeZone=Pacific/Auckland",
});
const database = drizzle({ client, schema });

afterAll(async () => {
  await client.end();
});

const NOW = new Date("2026-10-01T12:00:00.000Z");
const WINDOW_MS = GUEST_SIGN_IN_WINDOW_SECONDS * 1000;
const plus = (date: Date, ms: number) => new Date(date.getTime() + ms);
const NO_USERS = {
  guestsDeleted: 0,
  accountsWarned: 0,
  warningsFailed: 0,
  accountsDeleted: 0,
  skipped: 0,
};

// Sign-in codes as Better Auth stores them, named by when they expire.
const CODES = {
  "long-expired": plus(NOW, -3 * 24 * 60 * 60 * 1000),
  "just-expired": plus(NOW, -1),
  "expires-now": NOW,
  live: plus(NOW, 5 * 60 * 1000),
};

// Counters of both writers, named by their last request: Better Auth's per IP
// and path, ours per email.
const COUNTERS = {
  "10.0.0.1|/sign-in/anonymous": NOW.getTime() - 3 * WINDOW_MS,
  "email-otp:old@example.com": NOW.getTime() - WINDOW_MS - 1,
  "email-otp:at-the-window@example.com": NOW.getTime() - WINDOW_MS,
  "10.0.0.2|/sign-in/anonymous": NOW.getTime() - WINDOW_MS + 1,
  "email-otp:live@example.com": NOW.getTime() - 1000,
};

async function seedLeftovers() {
  await database.insert(verification).values(
    Object.entries(CODES).map(([name, expiresAt]) => ({
      id: name,
      identifier: `sign-in-otp-${name}@example.com`,
      value: "123456:0",
      expiresAt,
    })),
  );
  await database.insert(rateLimit).values(
    Object.entries(COUNTERS).map(([key, lastRequest]) => ({
      id: key,
      key,
      count: 1,
      lastRequest,
    })),
  );
}

// Counters by key, each with its `lastRequest`.
async function seedCounters(counters: Record<string, number>) {
  await database.insert(rateLimit).values(
    Object.entries(counters).map(([key, lastRequest]) => ({
      id: key,
      key,
      count: 1,
      lastRequest,
    })),
  );
}

async function leftovers() {
  const codes = await database.select({ id: verification.id }).from(verification);
  const counters = await database.select({ key: rateLimit.key }).from(rateLimit);
  return {
    verification: codes.map((row) => row.id).toSorted(),
    rateLimit: counters.map((row) => row.key).toSorted(),
  };
}

const ALL = {
  verification: Object.keys(CODES).toSorted(),
  rateLimit: Object.keys(COUNTERS).toSorted(),
};
const LIVE = {
  verification: ["expires-now", "live"],
  rateLimit: [
    "10.0.0.2|/sign-in/anonymous",
    "email-otp:at-the-window@example.com",
    "email-otp:live@example.com",
  ],
};

// A guest the run deletes.
async function seedStaleGuest() {
  await database.insert(user).values({
    id: "stale-guest",
    name: "stale-guest",
    email: "temp-stale-guest@example.com",
    isAnonymous: true,
    createdAt: retentionCutoffs(NOW).guestInactiveSince,
  });
}

// The database with one method replaced.
const withBroken = (method: "select" | "delete", broken: (table: PgTable) => unknown) =>
  new Proxy(database, {
    get(target, property) {
      if (property !== method) return Reflect.get(target, property, target) as unknown;
      return broken;
    },
  });

// The run's two log channels, silenced and watched.
const watchLogs = () => ({
  info: vi.spyOn(console, "info").mockImplementation(() => undefined),
  error: vi.spyOn(console, "error").mockImplementation(() => undefined),
});

describe("a scheduled retention run and the rows nobody came back to", () => {
  beforeEach(async () => {
    await resetDatabase();
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("deletes sign-in codes past their expiry and counters older than the longest window, keeps the rest, and logs the counts", async () => {
    const { info, error } = watchLogs();
    await seedLeftovers();
    expect(await leftovers()).toEqual(ALL);

    await runScheduledRetention(database, NOW.getTime());

    // A code is still good at its expiry and goes after it; a counter goes
    // once it is older than the hour, as in Better Auth's own pruning.
    expect(await leftovers()).toEqual(LIVE);
    expect(info.mock.calls).toEqual([
      [expect.any(String), { ...NO_USERS, codesPruned: 2, countersPruned: 2 }],
    ]);
    expect(error).not.toHaveBeenCalled();
  });

  it("deletes a hashed counter once its window has ended, without waiting the hour", async () => {
    watchLogs();
    const hash = "a".repeat(64);
    // These rows hold the end of their window as `lastRequest`.
    const ended = [
      `addr-day:${hash}`,
      `net-day:${hash}`,
      "budget:2026-09-30:all",
      "pow-used:0b9c1d5e-challenge",
      `ba:${hash}`,
    ];
    await seedCounters(Object.fromEntries(ended.map((key) => [key, NOW.getTime() - 1])));
    // A window that ends at the run has ended: the next request would start a new one.
    await seedCounters({ [`addr-hour:${hash}`]: NOW.getTime() });

    await runScheduledRetention(database, NOW.getTime());

    expect((await leftovers()).rateLimit).toEqual([]);
  });

  it("keeps a hashed counter that is still in its window", async () => {
    watchLogs();
    const hash = "b".repeat(64);
    const DAY_MS = 24 * WINDOW_MS;
    // First written 24 h minus 1 ms before the run, so its day ends 1 ms after it.
    const firstSend = NOW.getTime() - DAY_MS + 1;
    const live = {
      [`addr-day:${hash}`]: firstSend + DAY_MS,
      [`ba:${hash}`]: NOW.getTime() + 30 * 1000,
    };
    await seedCounters(live);

    await runScheduledRetention(database, NOW.getTime());

    expect((await leftovers()).rateLimit).toEqual(Object.keys(live).toSorted());
  });

  it("deletes a plain counter from before the hashed keys only once it is older than the hour", async () => {
    watchLogs();
    // Better Auth's own store wrote `<ip>|<path>` with the last request's time.
    await seedCounters({
      "10.0.0.3|/email-otp/send-verification-otp": NOW.getTime() - WINDOW_MS - 1,
      "10.0.0.4|/email-otp/send-verification-otp": NOW.getTime() - 59 * 60 * 1000,
    });

    await runScheduledRetention(database, NOW.getTime());

    expect((await leftovers()).rateLimit).toEqual(["10.0.0.4|/email-otp/send-verification-otp"]);
  });

  it("does nothing a second time", async () => {
    const { info } = watchLogs();
    await seedLeftovers();
    await runScheduledRetention(database, NOW.getTime());
    info.mockClear();

    await runScheduledRetention(database, NOW.getTime());

    expect(await leftovers()).toEqual(LIVE);
    expect(info.mock.calls).toEqual([
      [expect.any(String), { ...NO_USERS, codesPruned: 0, countersPruned: 0 }],
    ]);
  });

  it("still deletes the users when the prune fails, and the run fails with the reason", async () => {
    const { info, error } = watchLogs();
    await seedLeftovers();
    await seedStaleGuest();
    // Deletes outside a transaction fail: the prune's. The users go in one.
    const failing = withBroken("delete", () => ({
      where: () => Promise.reject(new Error("connection lost")),
    }));

    const run = runScheduledRetention(failing, NOW.getTime());

    await expect(run).rejects.toThrow("retention run failed: connection lost");
    expect(await database.select({ id: user.id }).from(user)).toEqual([]);
    expect(await leftovers()).toEqual(ALL);
    expect(info.mock.calls).toEqual([[expect.any(String), { ...NO_USERS, guestsDeleted: 1 }]]);
    expect(error.mock.calls).toEqual([[expect.any(String), { reason: "connection lost" }]]);
  });

  it("still prunes when the user rules fail, and the run fails with the reason", async () => {
    const { info, error } = watchLogs();
    await seedLeftovers();
    await seedStaleGuest();
    const failing = withBroken("select", () => {
      throw new Error("connection lost");
    });

    const run = runScheduledRetention(failing, NOW.getTime());

    await expect(run).rejects.toThrow("retention run failed: connection lost");
    expect(await leftovers()).toEqual(LIVE);
    expect(await database.select({ id: user.id }).from(user)).toEqual([{ id: "stale-guest" }]);
    expect(info).not.toHaveBeenCalled();
    expect(error.mock.calls).toEqual([[expect.any(String), { reason: "connection lost" }]]);
  });
});
