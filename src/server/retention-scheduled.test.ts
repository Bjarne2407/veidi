import { DrizzleQueryError } from "drizzle-orm";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { db } from "@/server/db/client";

import { runScheduledRetention } from "./retention";

const SCHEDULED = Date.UTC(2026, 9, 1, 4, 0, 0);

// A database whose every select ends in `limit`, the way the job's three do,
// and whose prune finds nothing.
function databaseWhere(limit: () => Promise<unknown[]>) {
  const chain = { from: () => chain, where: () => chain, orderBy: () => chain, limit };
  const pruning = { where: () => Promise.resolve({ rowCount: 0 }) };
  return { select: () => chain, delete: () => pruning } as unknown as typeof db;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("a scheduled retention run", () => {
  it("logs the counts once and nothing else", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const database = databaseWhere(() => Promise.resolve([]));

    await runScheduledRetention(database, SCHEDULED);

    expect(info.mock.calls).toEqual([
      [
        expect.any(String),
        {
          guestsDeleted: 0,
          accountsWarned: 0,
          warningsFailed: 0,
          accountsDeleted: 0,
          skipped: 0,
          codesPruned: 0,
          countersPruned: 0,
        },
      ],
    ]);
    expect(error).not.toHaveBeenCalled();
  });

  it("fails with the driver's reason and keeps the statement's parameters out of the log", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const failed = new DrizzleQueryError(
      "delete from user where id in ($1)",
      ["user-id-1"],
      new Error("Connection terminated unexpectedly"),
    );
    const database = databaseWhere(() => Promise.reject(failed));

    const run = runScheduledRetention(database, SCHEDULED);

    await expect(run).rejects.toThrow("retention run failed: Connection terminated unexpectedly");
    const thrown: unknown = await run.catch((caught: unknown) => caught);
    expect(thrown).not.toBe(failed);
    expect(thrown).not.toHaveProperty("cause");
    expect(error.mock.calls).toEqual([
      [expect.any(String), { reason: "Connection terminated unexpectedly" }],
    ]);
    expect(JSON.stringify([error.mock.calls, String(thrown)])).not.toContain("user-id-1");
    expect(info).not.toHaveBeenCalled();
  });

  it("fails with a plain error's own message", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const database = databaseWhere(() => Promise.reject(new Error("getaddrinfo ENOTFOUND db")));

    const run = runScheduledRetention(database, SCHEDULED);

    await expect(run).rejects.toThrow("retention run failed: getaddrinfo ENOTFOUND db");
    expect(error.mock.calls).toEqual([
      [expect.any(String), { reason: "getaddrinfo ENOTFOUND db" }],
    ]);
  });

  it("fails with unknown as the reason when what was thrown is no Error", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const database = databaseWhere(
      vi.fn<() => Promise<unknown[]>>().mockRejectedValue("user-id-1 went wrong"),
    );

    const run = runScheduledRetention(database, SCHEDULED);

    await expect(run).rejects.toThrow(/^retention run failed: unknown$/);
    expect(error.mock.calls).toEqual([[expect.any(String), { reason: "unknown" }]]);
  });
});
