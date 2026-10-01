import { randomUUID } from "node:crypto";

import { beforeEach, describe, expect, it } from "vitest";

import { db } from "@/server/db/client";
import { event, user } from "@/server/db/schema";
import { resetDatabase } from "@/test/db";

import { ERROR_RATE_LIMIT, lessonStarts, phraseErrorRates } from "./content-quality";

async function addUser(id: string) {
  await db.insert(user).values({ id, name: id, email: `${id}@example.com` });
}

async function addEvent(userId: string, kind: string, ref: string, data: object = {}) {
  await db.insert(event).values({
    id: randomUUID(),
    userId,
    at: new Date(Date.UTC(2026, 2, 10, 10)),
    offsetMin: 0,
    kind,
    ref,
    data,
  } as typeof event.$inferInsert);
}

async function answers(userId: string, ref: string, results: string[]) {
  for (const result of results) await addEvent(userId, "answer", ref, { result });
}

beforeEach(async () => {
  await resetDatabase();
  await addUser("a");
  await addUser("b");
});

describe("phraseErrorRates", () => {
  it("gives an empty list for an empty database", async () => {
    expect(await phraseErrorRates()).toEqual([]);
  });

  it("leaves out 4 attempts and keeps 5", async () => {
    await answers("a", "four", ["wrong", "ok", "ok", "ok"]);
    await answers("a", "five", ["wrong", "ok", "ok", "ok", "ok"]);
    expect(await phraseErrorRates()).toEqual([{ itemId: "five", attempts: 5, wrong: 1 }]);
  });

  it("counts almost and ok as right", async () => {
    await answers("a", "x", ["wrong", "almost", "almost", "ok", "ok", "wrong"]);
    expect(await phraseErrorRates()).toEqual([{ itemId: "x", attempts: 6, wrong: 2 }]);
  });

  it("leaves out a phrase answered right five times", async () => {
    await answers("a", "x", ["ok", "ok", "almost", "ok", "ok"]);
    expect(await phraseErrorRates()).toEqual([]);
  });

  it("orders by rate, then attempts, then item id", async () => {
    await answers("a", "low", ["wrong", "ok", "ok", "ok", "ok"]);
    await answers("a", "tie-b", ["wrong", "wrong", "ok", "ok", "ok"]);
    await answers("a", "tie-a", ["wrong", "wrong", "ok", "ok", "ok"]);
    await answers("a", "more", [
      "wrong",
      "wrong",
      "wrong",
      "ok",
      "ok",
      "ok",
      "ok",
      "ok",
      "ok",
      "ok",
    ]);
    await answers("a", "worst", ["wrong", "wrong", "wrong", "wrong", "ok"]);
    const ids = (await phraseErrorRates()).map((r) => r.itemId);
    expect(ids).toEqual(["worst", "tie-a", "tie-b", "more", "low"]);
  });

  it("puts higher attempts first at the same rate", async () => {
    await answers("a", "small", ["wrong", "ok", "ok", "ok", "ok"]);
    await answers("a", "big", ["wrong", "wrong", "ok", "ok", "ok", "ok", "ok", "ok", "ok", "ok"]);
    expect((await phraseErrorRates()).map((r) => r.itemId)).toEqual(["big", "small"]);
  });

  it("returns at most the limit, keeping the worst", async () => {
    for (let i = 0; i < ERROR_RATE_LIMIT + 3; i++) {
      const ref = `p${String(i).padStart(2, "0")}`;
      // p00 is the worst; each later one has one more right answer.
      await answers("a", ref, ["wrong", ...Array<string>(4 + i).fill("ok")]);
    }
    const rows = await phraseErrorRates();
    expect(rows).toHaveLength(ERROR_RATE_LIMIT);
    expect(rows[0]?.itemId).toBe("p00");
  });

  it("adds attempts across several users", async () => {
    await answers("a", "x", ["wrong", "ok", "ok"]);
    await answers("b", "x", ["wrong", "ok"]);
    expect(await phraseErrorRates()).toEqual([{ itemId: "x", attempts: 5, wrong: 2 }]);
  });

  it("ignores events that are not answers", async () => {
    await answers("a", "x", ["wrong", "ok", "ok", "ok"]);
    await addEvent("a", "lesson", "x");
    await addEvent("a", "time", "x", { ms: 1 });
    expect(await phraseErrorRates()).toEqual([]);
  });

  it("treats a ref with SQL characters as data", async () => {
    const ref = "x'; drop table event; --";
    await answers("a", ref, ["wrong", "ok", "ok", "ok", "ok"]);
    expect(await phraseErrorRates()).toEqual([{ itemId: ref, attempts: 5, wrong: 1 }]);
  });
});

describe("lessonStarts", () => {
  it("gives an empty list for an empty database", async () => {
    expect(await lessonStarts()).toEqual([]);
  });

  it("counts a user once per lesson even with two lesson events", async () => {
    await addEvent("a", "lesson", "l1");
    await addEvent("a", "lesson", "l1");
    await addEvent("b", "lesson", "l1");
    await addEvent("a", "lesson", "l2");
    expect(await lessonStarts()).toEqual([
      { lessonId: "l1", users: 2 },
      { lessonId: "l2", users: 1 },
    ]);
  });

  it("ignores events that are not lesson events", async () => {
    await addEvent("a", "answer", "l1", { result: "ok" });
    expect(await lessonStarts()).toEqual([]);
  });
});
