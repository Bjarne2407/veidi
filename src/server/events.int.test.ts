import type { Pool } from "pg";
import { v7 as uuidv7 } from "uuid";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import type { PostEventsRequest } from "@/contracts/api";
import { user } from "@/server/db/schema";
import { resetDatabase } from "@/test/db";

import { insertEvents, listEvents } from "./events";

// The same client as src/server/db/client.ts, plus a logger that records SQL.
const { queries, pool } = vi.hoisted(() => ({
  queries: [] as string[],
  pool: { current: undefined as Pool | undefined },
}));

vi.mock("@/server/db/client", async () => {
  const { drizzle } = await import("drizzle-orm/node-postgres");
  const { Pool } = await import("pg");
  const schema = await import("@/server/db/schema");
  const { env } = await import("@/server/env");
  const client = new Pool({ connectionString: env.DATABASE_URL });
  pool.current = client;
  return {
    db: drizzle({
      client,
      schema,
      logger: { logQuery: (query: string) => void queries.push(query) },
    }),
  };
});

afterAll(async () => {
  await pool.current?.end();
});

function twoHundredEvents(): PostEventsRequest["events"] {
  const at = Date.now() - 60_000;
  return Array.from({ length: 200 }, (_, i) => {
    const base = { id: uuidv7(), at: at + i, offsetMin: 180 };
    if (i % 3 === 0) return { ...base, kind: "lesson", ref: "u01-l1", data: {} };
    if (i % 3 === 1) return { ...base, kind: "time", ref: "session", data: { ms: 1000 + i } };
    return { ...base, kind: "sound", ref: "s:length", data: { isCorrect: i % 2 === 0 } };
  });
}

describe("event queries", () => {
  beforeEach(async () => {
    await resetDatabase();
    const { db } = await import("@/server/db/client");
    await db.insert(user).values({ id: "u1", name: "u1", email: "u1@example.com" });
  });

  it("inserts 200 events in one statement", async () => {
    const events = twoHundredEvents();
    queries.length = 0;

    const added = await insertEvents("u1", events);

    expect(added).toBe(200);
    expect(queries).toHaveLength(1);
    expect(queries[0]).toMatch(/^insert into "event"/);
    expect(queries[0]).toContain("on conflict");
  });

  it("skips 200 stored events in one statement and adds none", async () => {
    const events = twoHundredEvents();
    await insertEvents("u1", events);
    queries.length = 0;

    const added = await insertEvents("u1", events);

    expect(added).toBe(0);
    expect(queries).toHaveLength(1);
  });

  it("reads the log in one statement", async () => {
    await insertEvents("u1", twoHundredEvents());
    queries.length = 0;

    const log = await listEvents("u1");

    expect(log).toHaveLength(200);
    expect(queries).toHaveLength(1);
    expect(queries[0]).toMatch(/^select /);
  });

  it("stores a unit test event and reads it back as sent", async () => {
    const test = {
      id: uuidv7(),
      at: Date.now() - 1000,
      offsetMin: 180,
      kind: "test",
      ref: "unit",
      data: {
        unit: 1,
        mode: "gate",
        asked: ["u01-1-01", "u01-1-02"],
        almost: [],
        missed: ["u01-1-02"],
      },
    } satisfies PostEventsRequest["events"][number];

    expect(await insertEvents("u1", [test])).toBe(1);
    expect(await listEvents("u1")).toEqual([test]);
  });
});
