import { randomUUID } from "node:crypto";

import { beforeEach, describe, expect, it } from "vitest";

import { setSignupMode } from "@/server/auth/test-helpers";
import { db } from "@/server/db/client";
import { event } from "@/server/db/schema";
import { resetDatabase } from "@/test/db";

import { itemAnswerStats } from "./item-answers";
import { userWithCookie } from "./test-helpers";

async function answers(ref: string, results: string[]) {
  await db.insert(event).values(
    results.map(
      (result, i) =>
        ({
          id: randomUUID(),
          userId: "learner-id",
          at: new Date(Date.UTC(2026, 0, 1, 10, i)),
          offsetMin: 0,
          kind: "answer",
          ref,
          data: { result },
        }) as typeof event.$inferInsert,
    ),
  );
}

describe("itemAnswerStats", () => {
  beforeEach(async () => {
    await resetDatabase();
    await setSignupMode("public");
    await userWithCookie("learner-id", "learner@example.com");
  });

  it("returns an empty map for no ids", async () => {
    expect((await itemAnswerStats([])).size).toBe(0);
  });

  it("leaves out an item with no answers", async () => {
    await answers("other", ["ok"]);
    expect(await itemAnswerStats(["quiet"])).toEqual(new Map());
  });

  it("counts an almost as an attempt and not as wrong", async () => {
    // ok + almost + wrong: 3 attempts, only the wrong one is wrong.
    await answers("item-a", ["ok", "almost", "wrong"]);
    expect(await itemAnswerStats(["item-a"])).toEqual(
      new Map([["item-a", { attempts: 3, wrong: 1 }]]),
    );
  });

  it("keeps the counts of two ids in one call apart", async () => {
    await answers("item-a", ["wrong", "wrong", "ok"]);
    await answers("item-b", ["ok", "almost"]);
    expect(await itemAnswerStats(["item-a", "item-b"])).toEqual(
      new Map([
        ["item-a", { attempts: 3, wrong: 2 }],
        ["item-b", { attempts: 2, wrong: 0 }],
      ]),
    );
  });

  it("does not count answers of an item that was not asked for", async () => {
    await answers("item-a", ["wrong"]);
    await answers("item-b", ["wrong", "wrong"]);
    expect(await itemAnswerStats(["item-a"])).toEqual(
      new Map([["item-a", { attempts: 1, wrong: 1 }]]),
    );
  });

  it("does not count events that are not answers", async () => {
    await db.insert(event).values({
      id: randomUUID(),
      userId: "learner-id",
      at: new Date(Date.UTC(2026, 0, 1)),
      offsetMin: 0,
      kind: "sound",
      ref: "item-a",
      data: { result: "wrong" },
    } as typeof event.$inferInsert);
    expect(await itemAnswerStats(["item-a"])).toEqual(new Map());
  });
});
