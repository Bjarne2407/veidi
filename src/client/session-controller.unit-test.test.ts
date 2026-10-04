// Plan 57: a test session grades every answer; a gate test records each as an
// answer event, a test-out none, and the last answer records the `test` event.
// A test left before its last answer records no `test` event.
import { describe, expect, it } from "vitest";

import { createSessionController, type SessionController } from "@/client/session-controller";
import type { CardActivity } from "@/contracts/activity";
import { eventSchema, type ProgressEvent } from "@/contracts/events";
import { type ProgressState, UNIT_TEST_SIZE } from "@/contracts/progress";
import { DAY_MS, NOW, OFFSET } from "@/domain/__fixtures__/planner-content";
import { nextId } from "@/domain/__fixtures__/reducer-content";
import { itemsOf, TEST_CONTENT } from "@/domain/__fixtures__/unit-test-content";
import { unitsDone } from "@/domain/__fixtures__/unit-test-progress";
import type { SessionKind } from "@/domain/planner";
import { emptyState } from "@/domain/reducer";
import { lessonStatus } from "@/domain/stats";

const ITEMS = new Map([1, 2].flatMap(itemsOf).map((item) => [item.id, item]));
// NOW is 15:00 in Tallinn on 2026-09-30; the next day starts at 4 am there, 01:00 UTC.
const NEXT_4AM = Date.UTC(2026, 9, 1, 1, 0);

interface Rig {
  controller: SessionController;
  events: ProgressEvent[];
  clock: { ms: number };
}

function rig(kind: SessionKind, progress: ProgressState): Rig {
  const clock = { ms: NOW };
  const events: ProgressEvent[] = [];
  const controller = createSessionController({
    content: TEST_CONTENT,
    progress,
    kind,
    now: () => clock.ms,
    offsetMin: () => OFFSET,
    record: (input) => {
      const event = eventSchema.parse({ ...input, id: nextId(), at: clock.ms, offsetMin: OFFSET });
      events.push(event);
      return event;
    },
  });
  return { controller, events, clock };
}

type Answer = "ok" | "almost" | "wrong";

function answerFor(activity: CardActivity, how: Answer): string {
  const item = ITEMS.get(activity.id);
  if (!item) throw new Error(`no item ${activity.id}`);
  const right = activity.mode === "cloze" && item.cloze ? item.cloze : item.et;
  if (how === "wrong") return "nope";
  // One letter short: a typo in a whole phrase ("et u01-1-01" has slack 1).
  return how === "almost" ? right.slice(0, -1) : right;
}

// Answers the session's questions with `plan`, one per question in order, at
// most `limit` of them. Returns the ids asked.
function take(r: Rig, plan: (n: number, activity: CardActivity) => Answer, limit = 99): string[] {
  const asked: string[] = [];
  for (let n = 0; n < limit && !r.controller.isDone(); n++) {
    const activity = r.controller.current();
    if (activity?.kind !== "card") throw new Error(`unexpected ${String(activity?.kind)}`);
    expect(activity.isExtra).toBe(false);
    r.clock.ms += 5_000;
    const outcome = r.controller.answerCard(answerFor(activity, plan(n, activity)));
    expect(outcome.result).toBe(plan(n, activity));
    asked.push(activity.id);
    r.controller.next();
  }
  return asked;
}

const ofKind = <K extends ProgressEvent["kind"]>(events: readonly ProgressEvent[], kind: K) =>
  events.filter((e): e is Extract<ProgressEvent, { kind: K }> => e.kind === kind);

describe("a gate test", () => {
  it("records 20 answers and a passed test with 17 right, and the next unit opens", () => {
    const r = rig({ kind: "test", unit: 1, mode: "gate" }, unitsDone([1]));
    const asked = take(r, (n) => (n < 17 ? "ok" : "wrong"));
    expect(r.controller.isDone()).toBe(true);
    expect(asked).toHaveLength(UNIT_TEST_SIZE);
    expect(ofKind(r.events, "answer").map((e) => e.ref)).toEqual(asked);
    expect(ofKind(r.events, "test").map((e) => e.data)).toEqual([
      { unit: 1, mode: "gate", asked, almost: [], missed: asked.slice(17) },
    ]);
    expect(r.controller.progress().tests["1"]).toEqual({ lastDay: "2026-09-30", passed: true });
    const status = lessonStatus(TEST_CONTENT, r.controller.progress(), r.clock.ms, OFFSET);
    expect(status).toMatchObject({ ok: true, lesson: { id: "u02-1" } });
  });

  it("lists a typo as almost and a wrong answer as missed", () => {
    const r = rig({ kind: "test", unit: 1, mode: "gate" }, unitsDone([1]));
    // The sample's first whole-phrase question gets a typo, the last one is wrong.
    const asked = take(r, (n, a) =>
      n === UNIT_TEST_SIZE - 1 ? "wrong" : a.mode !== "cloze" && n < 3 ? "almost" : "ok",
    );
    const answers = ofKind(r.events, "answer");
    const by = (result: string) =>
      answers.filter((e) => e.data.result === result).map((e) => e.ref);
    expect(by("almost").length).toBeGreaterThan(0);
    expect(ofKind(r.events, "test").map((e) => e.data)).toEqual([
      { unit: 1, mode: "gate", asked, almost: by("almost"), missed: [asked.at(-1)] },
    ]);
  });

  it("records no test when left after 5 answers", () => {
    const r = rig({ kind: "test", unit: 1, mode: "gate" }, unitsDone([1]));
    take(r, () => "ok", 5);
    r.controller.end();
    expect(ofKind(r.events, "answer")).toHaveLength(5);
    expect(ofKind(r.events, "test")).toEqual([]);
    expect(r.controller.progress().tests).toEqual({});
  });

  it("counts only the first answer to a question and records the test once", () => {
    const r = rig({ kind: "test", unit: 1, mode: "gate" }, unitsDone([1]));
    take(r, () => "ok", UNIT_TEST_SIZE - 1);
    const last = r.controller.current();
    if (last?.kind !== "card") throw new Error("no last question");
    r.controller.answerCard("nope");
    r.controller.answerCard(answerFor(last, "ok"));
    const tests = ofKind(r.events, "test");
    expect(tests).toHaveLength(1);
    expect(tests[0]?.data.missed).toEqual([last.id]);
  });
});

describe("a test-out", () => {
  it("records only the failed test with 15 right, and saves nothing else", () => {
    const r = rig({ kind: "test", unit: 2, mode: "out" }, emptyState());
    const asked = take(r, (n) => (n < 15 ? "ok" : "wrong"));
    expect(r.controller.isDone()).toBe(true);
    expect(r.events.filter((e) => e.kind !== "time" && e.kind !== "test")).toEqual([]);
    expect(ofKind(r.events, "test").map((e) => e.data)).toEqual([
      { unit: 2, mode: "out", asked, almost: [], missed: asked.slice(15) },
    ]);
    const after = r.controller.progress();
    expect(after.cards).toEqual({});
    expect(after.lessons).toEqual({});
    expect(after.tests).toEqual({ "2": { lastDay: "2026-09-30", passed: false } });
  });

  it("passed with 2 wrong leaves those 2 learning and due tomorrow", () => {
    const r = rig({ kind: "test", unit: 2, mode: "out" }, emptyState());
    const asked = take(r, (n) => (n < 18 ? "ok" : "wrong"));
    expect(ofKind(r.events, "answer")).toEqual([]);
    const { cards, lessons } = r.controller.progress();
    for (const id of asked.slice(18)) {
      expect(cards[id]).toMatchObject({ state: "learning", inputMode: "typing" });
      expect(cards[id]?.dueAtMs).toBe(NEXT_4AM);
    }
    for (const id of asked.slice(0, 18)) {
      expect(cards[id]?.state).toBe("review");
      expect(cards[id]?.dueAtMs).toBeGreaterThan(NOW + 6 * DAY_MS);
    }
    expect(Object.keys(lessons).toSorted()).toEqual(["u02-1", "u02-2", "u02-3", "u02-4"]);
  });

  it("asks nothing and records nothing when the test-out isn't open", () => {
    // Tried today: P19 (2026-10-04) offers a test-out on a started unit too.
    const tried = { tests: { "1": { lastDay: "2026-09-30", passed: false } } };
    const r = rig({ kind: "test", unit: 1, mode: "out" }, unitsDone([1], tried));
    expect(r.controller.isDone()).toBe(true);
    expect(r.controller.current()).toBeNull();
    r.controller.end();
    expect(r.events).toEqual([]);
  });
});
