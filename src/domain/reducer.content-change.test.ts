// What one learner's event log replays to when the content changes under it
// (plan C9a step 5). The log is written against content v1 and replayed
// against v1 and v2; every value below is today's behaviour of the reducer,
// planner and stats, pinned so a change to any of them shows up here.
import { describe, expect, it } from "vitest";

import type { Content, Item, Lesson } from "@/contracts/content";
import { type ProgressEvent, RATING } from "@/contracts/events";
import type { ProgressState } from "@/contracts/progress";
import { answerEvent, OFFSET } from "@/domain/__fixtures__/planner-content";
import { lessonEvent } from "@/domain/__fixtures__/reducer-content";
import { newSession, type Plan, planNext } from "@/domain/planner";
import { replay } from "@/domain/reducer";
import { lessonStatus } from "@/domain/stats";

const MINUTE_MS = 60_000;

// Lesson ids: C is new in v2 and sits between B and D in course order.
const A = "u01-1";
const B = "u01-2";
const C = "u01-4";
const D = "u01-3";

// Item ids, named after the plan's cases.
const N = "u01-n"; // new in A under v2
const M = "u01-m"; // D under v1, A under v2
const X = "u01-x"; // A under v1, the unstarted C under v2
const Y = "u01-y"; // A under v1, B under v2
const R = "u01-r"; // in A, removed under v2
const B_OWN = "u01-b-own"; // stays in B
const D_OWN = "u01-d-own"; // stays in D

const item = (id: string, fields: Partial<Item> = {}): Item => ({
  id,
  et: `et ${id}`,
  en: `en ${id}`,
  tags: ["g:test"],
  words: [],
  ...fields,
});

const lesson = (id: string, items: Item[]): Lesson => ({
  id,
  title: `Lesson ${id}`,
  situation: "Somewhere",
  grammar: "<p>none</p>",
  items,
  shadow: [],
});

const content = (lessons: Lesson[]): Content => ({
  units: [{ unit: 1, title: "Unit 1", goal: "Goal", lessons }],
  tags: { "g:test": "Test" },
});

const V1 = content([
  lesson(A, [item(X), item(Y), item(R)]),
  lesson(B, [item(B_OWN)]),
  lesson(D, [item(M), item(D_OWN)]),
]);

const LESSON_C = lesson(C, [item(X)]);

const V2 = content([
  lesson(A, [item(N), item(M), item(R, { removed: true })]),
  lesson(B, [item(B_OWN), item(Y)]),
  LESSON_C,
  lesson(D, [item(D_OWN)]),
]);

// Three days at noon in Tallinn (+180). No time events, so no lesson is overdue.
const DAY_A = "2026-09-28";
const DAY_Y = "2026-09-29";
const DAY_B = "2026-09-30";
const T_A = Date.UTC(2026, 8, 28, 9, 0);
const T_Y = Date.UTC(2026, 8, 29, 9, 0);
const T_B = Date.UTC(2026, 8, 30, 9, 0);
const NOW = T_B + MINUTE_MS;

const answer = (ref: string, at: number): ProgressEvent =>
  answerEvent(ref, "tiles", "ok", RATING.good, at);

// Lesson A, X answered on two days, R and Y once each, then lesson B.
const LOG: ProgressEvent[] = [
  lessonEvent(A, T_A, OFFSET),
  answer(X, T_A + MINUTE_MS),
  answer(R, T_A + 2 * MINUTE_MS),
  answer(X, T_Y),
  answer(Y, T_Y + MINUTE_MS),
  lessonEvent(B, T_B, OFFSET),
];

const STATE_V1 = replay(LOG, V1);
const STATE_V2 = replay(LOG, V2);

// A card as its lesson event made it, never answered.
const introducedAt = (atMs: number) => ({
  state: "learning",
  step: 0,
  stabilityDays: null,
  difficulty: null,
  dueAtMs: atMs,
  lastReviewAtMs: null,
  reps: 0,
  lapses: 0,
  introducedAtMs: atMs,
  inputMode: "tiles",
  tileCorrect: 0,
  typedWrongStreak: 0,
  hasFallenBack: false,
  lastWrongAnswers: [],
});

// The next activity of a fresh review, where the cards are served. A fresh
// lesson session from the same state must never start lesson A again.
function plan(v: Content, state: ProgressState, nowMs = NOW): Plan {
  const lesson = planNext(v, state, newSession(nowMs, { kind: "lesson" }), nowMs, OFFSET);
  expect(lesson.activity).not.toMatchObject({ kind: "lesson", lesson: { id: A } });
  return planNext(v, state, newSession(nowMs, { kind: "review" }), nowMs, OFFSET);
}

describe("the log under the content it was written against (v1)", () => {
  it("has a card for every item of both finished lessons, with its answers", () => {
    expect(Object.keys(STATE_V1.cards)).toEqual([X, Y, R, B_OWN]);
    expect(STATE_V1.cards[X]).toMatchObject({ reps: 2, introducedAtMs: T_A, inputMode: "typing" });
    expect(STATE_V1.cards[Y]).toMatchObject({ reps: 1, introducedAtMs: T_A });
    expect(STATE_V1.cards[R]).toMatchObject({ reps: 1, introducedAtMs: T_A });
    expect(STATE_V1.cards[B_OWN]).toEqual(introducedAt(T_B));
  });

  it("offers lesson D next", () => {
    expect(STATE_V1.lessons).toEqual({ [A]: DAY_A, [B]: DAY_B });
    expect(lessonStatus(V1, STATE_V1, NOW, OFFSET)).toEqual({
      ok: true,
      lesson: V1.units[0]!.lessons[2],
    });
  });
});

describe("the same log under v2", () => {
  it("keeps both lessons finished on their days", () => {
    expect(STATE_V2.lessons).toEqual({ [A]: DAY_A, [B]: DAY_B });
    expect(Object.keys(STATE_V2.cards)).toEqual([N, M, B_OWN, Y]);
  });

  describe("case 1, items that come into a finished lesson", () => {
    it("gives the new item and the item moved in a tile card due since the lesson's event", () => {
      expect(STATE_V2.cards[N]).toEqual(introducedAt(T_A));
      expect(STATE_V2.cards[M]).toEqual(introducedAt(T_A));
      expect(STATE_V2.cards[N]).toMatchObject({
        state: "learning",
        inputMode: "tiles",
        introducedAtMs: T_A,
        dueAtMs: T_A,
      });
    });

    it("counts both as fresh on the day lesson A was finished", () => {
      expect(STATE_V2.days[DAY_A]?.fresh).toBe(2);
    });

    it("serves the new item's card before the next lesson and never lesson A again", () => {
      expect(plan(V2, STATE_V2).activity).toMatchObject({ kind: "card", id: N });
      expect(plan(V2, STATE_V2).activity).toEqual({
        kind: "card",
        id: N,
        mode: "tiles",
        isExtra: false,
      });
      for (const nowMs of [T_A + MINUTE_MS, T_Y, T_B - MINUTE_MS]) {
        const before = replay(
          LOG.filter((e) => e.at <= nowMs),
          V2,
        );
        expect(plan(V2, before, nowMs).activity).toMatchObject({ kind: "card", id: N });
      }
      expect(plan(V1, STATE_V1).activity?.kind).not.toBe("lesson");
    });
  });

  describe("case 2, an item moved out of a finished lesson into an unstarted one", () => {
    it("has no card, so both its answers are dropped", () => {
      expect(STATE_V2.cards[X]).toBeUndefined();
      expect(STATE_V2.lessons[C]).toBeUndefined();
    });

    it("makes the new lesson the next one, before lesson D", () => {
      expect(lessonStatus(V2, STATE_V2, NOW, OFFSET)).toEqual({ ok: true, lesson: LESSON_C });
    });
  });

  describe("case 3, an item moved into a lesson finished later", () => {
    it("is introduced at the later lesson's event, without its earlier answer", () => {
      expect(STATE_V2.cards[Y]).toEqual(introducedAt(T_B));
    });
  });

  describe("case 4, a removed item", () => {
    it("has no card and is never served", () => {
      expect(STATE_V2.cards[R]).toBeUndefined();
      expect(plan(V2, STATE_V2).activity).not.toMatchObject({ id: R });
    });
  });

  it("drops every answer of the log, so no tag and no answer time is left", () => {
    expect(STATE_V1.tags).toMatchObject({ "g:test": { count: 4 }, "m:tiles": { count: 4 } });
    expect(STATE_V1.recentAnswerMs).toHaveLength(4);
    expect(STATE_V2.tags).toEqual({});
    expect(STATE_V2.recentAnswerMs).toEqual([]);
  });
});

describe("fresh, reviews and correct per day", () => {
  it("under v1 counts three fresh items, four answers and one more fresh item", () => {
    expect(STATE_V1.days).toEqual({
      // X, Y and R introduced; X and R answered.
      [DAY_A]: { practiceMs: 0, fresh: 3, reviews: 2, correct: 2 },
      // X and Y answered.
      [DAY_Y]: { practiceMs: 0, fresh: 0, reviews: 2, correct: 2 },
      // B's own item introduced.
      [DAY_B]: { practiceMs: 0, fresh: 1, reviews: 0, correct: 0 },
    });
  });

  it("under v2 counts no answer on any day, and the day with only answers is gone", () => {
    expect(STATE_V2.days).toEqual({
      // N and M introduced; the answers on X and R are dropped.
      [DAY_A]: { practiceMs: 0, fresh: 2, reviews: 0, correct: 0 },
      // B's own item and Y introduced.
      [DAY_B]: { practiceMs: 0, fresh: 2, reviews: 0, correct: 0 },
    });
    // The answers on X and Y were all it had.
    expect(STATE_V2.days[DAY_Y]).toBeUndefined();
  });
});
