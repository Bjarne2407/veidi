import { eq, type SQL } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as schema from "@/server/db/schema";
import { session, user } from "@/server/db/schema";
import { env } from "@/server/env";
import { resetDatabase } from "@/test/db";

import { retentionCutoffs, runRetention } from "./retention";

const plus = (date: Date, ms: number) => new Date(date.getTime() + ms);

// As in retention-job.int.test.ts: a connection away from UTC that records its
// SQL. This file covers a user who changes between a batch's select and its
// delete. Nobody here is due a warning, so no mail is sent.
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

type Transaction = Parameters<Parameters<typeof database.transaction>[0]>[0];

// The database, with something happening after a batch was selected and just
// before its delete statement runs. The job deletes inside a transaction, so
// that is where the user delete is held up; `between` runs on a connection of
// its own and is committed by then. The other deletes pass through.
function withBeforeDelete(between: () => Promise<unknown>) {
  const held = (tx: Transaction) =>
    new Proxy(tx, {
      get(target, property) {
        if (property !== "delete") return Reflect.get(target, property, target) as unknown;
        return (table: typeof user) => {
          if (table !== user) return target.delete(table);
          return {
            where: (condition: SQL | undefined) => ({
              returning: async (fields: { email: typeof user.email }) => {
                await between();
                return target.delete(table).where(condition).returning(fields);
              },
            }),
          };
        };
      },
    });
  return new Proxy(database, {
    get(target, property) {
      if (property !== "transaction") return Reflect.get(target, property, target) as unknown;
      return (run: (tx: Transaction) => Promise<unknown>) =>
        target.transaction((tx) => run(held(tx)));
    },
  });
}

describe("the retention job when a user changes between the select and the delete", () => {
  const NOW = new Date("2026-10-01T12:00:00.000Z");
  const { guestInactiveSince, warnedBefore } = retentionCutoffs(NOW);
  const LONG_BEFORE = new Date("2024-01-01T00:00:00.000Z");
  const NONE = {
    guestsDeleted: 0,
    accountsWarned: 0,
    warningsFailed: 0,
    accountsDeleted: 0,
    skipped: 0,
  };

  const guests = (...ids: string[]) =>
    ids.map((id) => ({
      id,
      name: id,
      email: `${id}@example.com`,
      isAnonymous: true,
      createdAt: guestInactiveSince,
    }));
  // Accounts whose warning is 14 days old: due.
  const warnedAccounts = (...ids: string[]) =>
    ids.map((id) => ({
      id,
      name: id,
      email: `${id}@example.com`,
      createdAt: LONG_BEFORE,
      retentionWarnedAt: warnedBefore,
    }));

  const userIds = async () =>
    (await database.select({ id: user.id }).from(user).orderBy(user.id)).map((row) => row.id);
  // The user deletes. Each has a delete per table that names the email after it
  // (retention-leftovers.int.test.ts).
  const deletes = () => queries.filter((query) => query.startsWith('delete from "user" '));
  const allDeletes = () => queries.filter((query) => query.startsWith("delete "));

  beforeEach(async () => {
    await resetDatabase();
    queries.length = 0;
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("keeps a guest who came back after the batch was selected, and deletes the other", async () => {
    await database.insert(user).values(guests("back-in-time", "still-away"));
    const racing = withBeforeDelete(() =>
      database.update(user).set({ lastSeenAt: NOW }).where(eq(user.id, "back-in-time")),
    );

    const summary = await runRetention(racing, NOW);

    // One delete statement, which had both ids and took one row.
    expect(deletes()).toHaveLength(1);
    expect(summary).toEqual({ ...NONE, guestsDeleted: 1 });
    expect(await userIds()).toEqual(["back-in-time"]);
  });

  it("keeps a warned account that logged in after the batch was selected, with its new session", async () => {
    await database.insert(user).values(warnedAccounts("back-in-time", "still-away"));
    const racing = withBeforeDelete(() =>
      database.insert(session).values({
        id: "s-back-in-time",
        token: "t-back-in-time",
        userId: "back-in-time",
        expiresAt: plus(NOW, 1000),
        createdAt: NOW,
        updatedAt: NOW,
      }),
    );

    const summary = await runRetention(racing, NOW);

    expect(deletes()).toHaveLength(1);
    expect(summary).toEqual({ ...NONE, accountsDeleted: 1 });
    expect(await userIds()).toEqual(["back-in-time"]);
    expect(await database.select({ id: session.id }).from(session)).toEqual([
      { id: "s-back-in-time" },
    ]);
  });

  it("keeps a warned account that was banned after the batch was selected", async () => {
    await database.insert(user).values(warnedAccounts("banned-in-time", "still-away"));
    const racing = withBeforeDelete(() =>
      database.update(user).set({ banned: true }).where(eq(user.id, "banned-in-time")),
    );

    const summary = await runRetention(racing, NOW);

    expect(summary).toEqual({ ...NONE, accountsDeleted: 1 });
    expect(await userIds()).toEqual(["banned-in-time"]);
  });

  it("deletes with the rule's condition and the batch's ids in the one statement", async () => {
    await database.insert(user).values([...guests("guest"), ...warnedAccounts("account")]);

    const summary = await runRetention(database, NOW);

    expect(summary).toEqual({ ...NONE, guestsDeleted: 1, accountsDeleted: 1 });
    expect(deletes()).toHaveLength(2);
    expect(allDeletes()).toHaveLength(6);
    // The sub-selects of the last activity keep their table names in a delete.
    for (const statement of deletes()) {
      expect(statement).toMatch(/^delete from "user" where \("user"\."id" in \(\$1\) and /);
      expect(statement).toContain('where "session"."user_id" = "user"."id"');
      expect(statement).toContain('where "event"."user_id" = "user"."id"');
    }
    expect(await userIds()).toEqual([]);
  });
});
