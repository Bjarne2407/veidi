import { randomUUID } from "node:crypto";

import { beforeEach, describe, expect, it } from "vitest";

import { db } from "@/server/db/client";
import { event, report, user } from "@/server/db/schema";
import { resetDatabase } from "@/test/db";

import {
  ERROR_RATE_LIMIT,
  lessonStarts,
  modeErrorRates,
  phraseErrorRates,
  reportsByCategory,
} from "./content-quality";

async function addUser(id: string) {
  await db.insert(user).values({ id, name: id, email: `${id}@example.com` });
}

// 10:00 UTC on 2026-03-10, offset 0: the app's today is 2026-03-10 and the 30 days start
// on 2026-02-09 (04:00 UTC is where each app day begins).
const NOW = new Date(Date.UTC(2026, 2, 10, 10));

async function addEvent(
  userId: string,
  kind: string,
  ref: string,
  data: object = {},
  at: Date = NOW,
) {
  await db.insert(event).values({
    id: randomUUID(),
    userId,
    at,
    offsetMin: 0,
    kind,
    ref,
    data,
  } as typeof event.$inferInsert);
}

async function answers(userId: string, ref: string, results: string[], at: Date = NOW) {
  for (const result of results) await addEvent(userId, "answer", ref, { result }, at);
}

async function addReport(
  itemId: string | null,
  category: string,
  createdAt: Date,
  resolvedAt: Date | null = null,
) {
  await db.insert(report).values({
    userId: "a",
    itemId,
    category,
    note: "note",
    context: {},
    createdAt,
    resolvedAt,
  } as typeof report.$inferInsert);
}

beforeEach(async () => {
  await resetDatabase();
  await addUser("a");
  await addUser("b");
});

describe("phraseErrorRates", () => {
  it("gives an empty list for an empty database", async () => {
    expect(await phraseErrorRates(NOW)).toEqual([]);
  });

  it("leaves out 4 attempts and keeps 5", async () => {
    await answers("a", "four", ["wrong", "ok", "ok", "ok"]);
    await answers("a", "five", ["wrong", "ok", "ok", "ok", "ok"]);
    expect(await phraseErrorRates(NOW)).toEqual([
      { itemId: "five", attempts: 5, wrong: 1, openReports: 0 },
    ]);
  });

  it("counts almost and ok as right", async () => {
    await answers("a", "x", ["wrong", "almost", "almost", "ok", "ok", "wrong"]);
    expect(await phraseErrorRates(NOW)).toEqual([
      { itemId: "x", attempts: 6, wrong: 2, openReports: 0 },
    ]);
  });

  it("leaves out a phrase answered right five times", async () => {
    await answers("a", "x", ["ok", "ok", "almost", "ok", "ok"]);
    expect(await phraseErrorRates(NOW)).toEqual([]);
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
    const ids = (await phraseErrorRates(NOW)).map((r) => r.itemId);
    expect(ids).toEqual(["worst", "tie-a", "tie-b", "more", "low"]);
  });

  it("puts higher attempts first at the same rate", async () => {
    await answers("a", "small", ["wrong", "ok", "ok", "ok", "ok"]);
    await answers("a", "big", ["wrong", "wrong", "ok", "ok", "ok", "ok", "ok", "ok", "ok", "ok"]);
    expect((await phraseErrorRates(NOW)).map((r) => r.itemId)).toEqual(["big", "small"]);
  });

  it("returns at most the limit, keeping the worst", async () => {
    for (let i = 0; i < ERROR_RATE_LIMIT + 3; i++) {
      const ref = `p${String(i).padStart(2, "0")}`;
      // p00 is the worst; each later one has one more right answer.
      await answers("a", ref, ["wrong", ...Array<string>(4 + i).fill("ok")]);
    }
    const rows = await phraseErrorRates(NOW);
    expect(rows).toHaveLength(ERROR_RATE_LIMIT);
    expect(rows[0]?.itemId).toBe("p00");
  });

  it("adds attempts across several users", async () => {
    await answers("a", "x", ["wrong", "ok", "ok"]);
    await answers("b", "x", ["wrong", "ok"]);
    expect(await phraseErrorRates(NOW)).toEqual([
      { itemId: "x", attempts: 5, wrong: 2, openReports: 0 },
    ]);
  });

  it("ignores events that are not answers", async () => {
    await answers("a", "x", ["wrong", "ok", "ok", "ok"]);
    await addEvent("a", "lesson", "x");
    await addEvent("a", "time", "x", { ms: 1 });
    expect(await phraseErrorRates(NOW)).toEqual([]);
  });

  it("counts an answer on the first of the 30 days and not one a minute earlier", async () => {
    const first = new Date(Date.UTC(2026, 1, 9, 4, 0));
    const before = new Date(Date.UTC(2026, 1, 9, 3, 59));
    // Inside: 5 answers from 04:00 on 02-09 (the first app day of the window) -> kept.
    await answers("a", "inside", ["wrong", "ok", "ok", "ok", "ok"], first);
    // 5 answers at 03:59 on 02-09 (app day 02-08, outside) -> 0 attempts, left out.
    await answers("a", "outside", ["wrong", "ok", "ok", "ok", "ok"], before);
    expect(await phraseErrorRates(NOW)).toEqual([
      { itemId: "inside", attempts: 5, wrong: 1, openReports: 0 },
    ]);
  });

  it("counts the 5 attempts only inside the 30 days", async () => {
    // 4 answers inside + 1 older one = 5 in the log, but only 4 inside -> left out.
    await answers("a", "x", ["wrong", "ok", "ok", "ok"]);
    await answers("a", "x", ["wrong"], new Date(Date.UTC(2026, 1, 1, 10)));
    expect(await phraseErrorRates(NOW)).toEqual([]);
  });

  it("counts all answers with range all and only the 30 days by default", async () => {
    const old = new Date(Date.UTC(2026, 0, 1, 10));
    await answers("a", "x", ["wrong", "ok", "ok", "ok", "ok"], old);
    expect(await phraseErrorRates(NOW)).toEqual([]);
    expect(await phraseErrorRates(NOW, "30d")).toEqual([]);
    expect(await phraseErrorRates(NOW, "all")).toEqual([
      { itemId: "x", attempts: 5, wrong: 1, openReports: 0 },
    ]);
  });

  it("counts only open reports per item, not resolved ones", async () => {
    await answers("a", "x", ["wrong", "ok", "ok", "ok", "ok"]);
    await answers("a", "y", ["wrong", "ok", "ok", "ok", "ok"]);
    await addReport("x", "estonian", NOW);
    await addReport("x", "audio", NOW, NOW);
    await addReport("y", "audio", NOW, NOW);
    const rows = await phraseErrorRates(NOW);
    expect(rows.find((r) => r.itemId === "x")?.openReports).toBe(1);
    expect(rows.find((r) => r.itemId === "y")?.openReports).toBe(0);
  });

  it("treats a ref with SQL characters as data", async () => {
    const ref = "x'; drop table event; --";
    await answers("a", ref, ["wrong", "ok", "ok", "ok", "ok"]);
    expect(await phraseErrorRates(NOW)).toEqual([
      { itemId: ref, attempts: 5, wrong: 1, openReports: 0 },
    ]);
  });
});

describe("modeErrorRates", () => {
  const mode = (m: string, result: string, at: Date = NOW) =>
    addEvent("a", "answer", "x", { mode: m, result }, at);

  it("gives all four modes at zero for an empty database", async () => {
    expect(await modeErrorRates(NOW)).toEqual([
      { mode: "tiles", answers: 0, wrong: 0, wrongShare: null },
      { mode: "produce", answers: 0, wrong: 0, wrongShare: null },
      { mode: "cloze", answers: 0, wrong: 0, wrongShare: null },
      { mode: "dictate", answers: 0, wrong: 0, wrongShare: null },
    ]);
  });

  it("counts wrong per mode and treats almost as right", async () => {
    await mode("tiles", "wrong");
    await mode("tiles", "almost");
    await mode("tiles", "ok");
    await mode("tiles", "ok");
    await mode("produce", "wrong");
    const rows = await modeErrorRates(NOW);
    expect(rows[0]).toEqual({ mode: "tiles", answers: 4, wrong: 1, wrongShare: 0.25 });
    expect(rows[1]).toEqual({ mode: "produce", answers: 1, wrong: 1, wrongShare: 1 });
    expect(rows[2]).toEqual({ mode: "cloze", answers: 0, wrong: 0, wrongShare: null });
  });

  it("counts an answer on the first of the 30 days and not one a minute earlier", async () => {
    await mode("cloze", "wrong", new Date(Date.UTC(2026, 1, 9, 4, 0)));
    await mode("cloze", "wrong", new Date(Date.UTC(2026, 1, 9, 3, 59)));
    expect((await modeErrorRates(NOW))[2]).toEqual({
      mode: "cloze",
      answers: 1,
      wrong: 1,
      wrongShare: 1,
    });
  });
});

describe("reportsByCategory", () => {
  it("gives all five categories at zero for an empty database", async () => {
    expect(await reportsByCategory(NOW)).toEqual([
      { category: "estonian", reports: 0 },
      { category: "translation", reports: 0 },
      { category: "audio", reports: 0 },
      { category: "bug", reports: 0 },
      { category: "other", reports: 0 },
    ]);
  });

  it("counts open and resolved reports per category, leaving others at 0", async () => {
    await addReport("x", "audio", NOW);
    await addReport("y", "audio", NOW, NOW);
    await addReport(null, "bug", NOW);
    const rows = await reportsByCategory(NOW);
    expect(rows.find((r) => r.category === "audio")?.reports).toBe(2);
    expect(rows.find((r) => r.category === "bug")?.reports).toBe(1);
    expect(rows.find((r) => r.category === "other")?.reports).toBe(0);
  });

  it("counts a report on the first of the 30 days and not one a minute earlier", async () => {
    await addEvent("a", "lesson", "l1"); // offset 0 is today's offset
    await addReport("x", "other", new Date(Date.UTC(2026, 1, 9, 4, 0)));
    await addReport("x", "other", new Date(Date.UTC(2026, 1, 9, 3, 59)));
    expect((await reportsByCategory(NOW)).find((r) => r.category === "other")?.reports).toBe(1);
  });

  it("reads created_at at the offset of the latest event", async () => {
    // Offset +180: the app day starts at 01:00 UTC. 01:00 on 02-09 is inside, 00:59 is not.
    await db.insert(event).values({
      id: randomUUID(),
      userId: "a",
      at: NOW,
      offsetMin: 180,
      kind: "lesson",
      ref: "l1",
      data: {},
    } as typeof event.$inferInsert);
    await addReport("x", "other", new Date(Date.UTC(2026, 1, 9, 1, 0)));
    await addReport("x", "other", new Date(Date.UTC(2026, 1, 9, 0, 59)));
    expect((await reportsByCategory(NOW)).find((r) => r.category === "other")?.reports).toBe(1);
  });

  it("leaves out a report from after today", async () => {
    await addReport("x", "other", new Date(Date.UTC(2026, 2, 11, 5)));
    expect((await reportsByCategory(NOW)).find((r) => r.category === "other")?.reports).toBe(0);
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
