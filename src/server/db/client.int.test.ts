import { AsyncLocalStorage } from "node:async_hooks";

import { eq, sql } from "drizzle-orm";
import { v7 as uuidv7 } from "uuid";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { consumeInvite } from "@/server/access";
import { onLinkAccount } from "@/server/auth/link";
import { db } from "@/server/db/client";
import { event, invite, user, userSettings } from "@/server/db/schema";
import { env } from "@/server/env";
import { resetDatabase } from "@/test/db";

const insertUser = (id: string) =>
  db.insert(user).values({ id, name: "Test", email: `${id}@example.com` });
const lessonEvent = (userId: string) => ({
  id: uuidv7(),
  userId,
  at: new Date(),
  offsetMin: 180,
  kind: "lesson" as const,
  ref: "u01-1",
  data: {},
});

describe("database", () => {
  beforeEach(resetDatabase);

  it("deletes a user's events with the user", async () => {
    await insertUser("u1");
    await db.insert(event).values(lessonEvent("u1"));
    await db.delete(user).where(eq(user.id, "u1"));
    expect(await db.$count(event)).toBe(0);
  });

  it("stores an event id only once", async () => {
    await insertUser("u1");
    const once = lessonEvent("u1");
    await db.insert(event).values(once);
    await db.insert(event).values(once).onConflictDoNothing();
    expect(await db.$count(event)).toBe(1);
  });

  it("rejects an unknown event kind", async () => {
    await insertUser("u1");
    const bad = { ...lessonEvent("u1"), kind: "streak" } as unknown as typeof event.$inferInsert;
    await expect(db.insert(event).values(bad)).rejects.toThrow();
  });

  it("rejects an offset outside UTC-12 to UTC+14", async () => {
    await insertUser("u1");
    await expect(
      db.insert(event).values({ ...lessonEvent("u1"), offsetMin: 841 }),
    ).rejects.toThrow();
  });
});

// Stands in for the OpenNext Worker entry: each request runs inside an
// AsyncLocalStorage store of { env, ctx, cf } exposed on this global.
const REQUEST_CONTEXT = Symbol.for("__cloudflare-context__");
const requests = new AsyncLocalStorage<object>();

// Runs fn as one simulated Worker request; `closed` settles once every
// promise the request handed to waitUntil has.
async function inRequest<T>(
  fn: () => Promise<T>,
  bindings: object = {},
): Promise<{ result: T; closed: Promise<unknown> }> {
  const pending: Promise<unknown>[] = [];
  const ctx = { waitUntil: (promise: Promise<unknown>) => pending.push(promise) };
  const result = await requests.run({ env: bindings, ctx, cf: undefined }, fn);
  return { result, closed: Promise.all(pending) };
}

describe("database in a Worker request", () => {
  beforeAll(() => {
    Object.defineProperty(globalThis, REQUEST_CONTEXT, {
      configurable: true,
      get: () => requests.getStore(),
    });
  });
  afterAll(() => {
    Reflect.deleteProperty(globalThis, REQUEST_CONTEXT);
  });
  beforeEach(resetDatabase);

  it("gives each request its own single connection and closes it after the request", async () => {
    const first = await inRequest(async () => {
      await db.execute(sql`select 1`);
      return db.$client;
    });
    const second = await inRequest(async () => {
      await db.execute(sql`select 1`);
      return db.$client;
    });

    expect(first.result).not.toBe(second.result);
    expect(first.result).not.toBe(db.$client);
    expect(first.result.options.max).toBe(1);
    await Promise.all([first.closed, second.closed]);
    expect(first.result.totalCount).toBe(0);
    expect(second.result.totalCount).toBe(0);
  });

  it("keeps one connection for a request's queries", async () => {
    const { result } = await inRequest(async () => {
      const pool = db.$client;
      await db.execute(sql`select 1`);
      return { same: db.$client === pool };
    });
    expect(result.same).toBe(true);
  });

  it("commits a guest merge run inside a request", async () => {
    await insertUser("guest");
    await insertUser("account");
    await db.insert(event).values([lessonEvent("guest"), lessonEvent("guest")]);
    await db.insert(userSettings).values({ userId: "guest", retention: 0.85, minutes: 10 });

    const { closed } = await inRequest(() =>
      onLinkAccount({
        anonymousUser: { user: { id: "guest" } },
        newUser: { user: { id: "account" } },
      }),
    );
    await closed;

    expect(await db.$count(event, eq(event.userId, "account"))).toBe(2);
    expect(await db.$count(userSettings, eq(userSettings.userId, "account"))).toBe(1);
  });

  it("commits an invite consumed in a transaction inside a request", async () => {
    await db.insert(invite).values({ code: "beta", label: "test", maxUses: 1 });

    const { result, closed } = await inRequest(() =>
      db.transaction((tx) => consumeInvite(tx, "beta")),
    );
    await closed;

    expect(result).toBe(true);
    const [row] = await db.select({ uses: invite.uses }).from(invite);
    expect(row?.uses).toBe(1);
  });

  // Stands in for Hyperdrive: the same database, told apart by the name the
  // connection gives itself. DATABASE_URL is only optional in production.
  const viaHyperdrive = new URL(env.DATABASE_URL ?? "");
  viaHyperdrive.searchParams.set("application_name", "via-hyperdrive");
  const applicationName = async () => {
    const { rows } = await db.execute(sql`select current_setting('application_name') as name`);
    return rows[0]?.name;
  };

  it("connects through the Hyperdrive binding when the request has one", async () => {
    const { result, closed } = await inRequest(applicationName, {
      HYPERDRIVE: { connectionString: viaHyperdrive.href },
    });
    await closed;
    expect(result).toBe("via-hyperdrive");
  });

  it("connects to DATABASE_URL when the request has no usable Hyperdrive binding", async () => {
    const none = await inRequest(applicationName);
    const empty = await inRequest(applicationName, { HYPERDRIVE: {} });
    await Promise.all([none.closed, empty.closed]);
    // The shared pool outside a request is DATABASE_URL's connection.
    const direct = await applicationName();
    expect(direct).not.toBe("via-hyperdrive");
    expect(none.result).toBe(direct);
    expect(empty.result).toBe(direct);
  });
});
