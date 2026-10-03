import { describe, expect, it } from "vitest";

import type { CardState, ProgressState } from "@/contracts/progress";
import {
  card,
  DAY_MS,
  NOW,
  OFFSET,
  PLANNER_CONTENT,
  progress,
  UNIT1_ITEMS,
} from "@/domain/__fixtures__/planner-content";
import { deepFreeze } from "@/domain/__fixtures__/reducer-content";
import { LATE_CONTENT } from "@/domain/__fixtures__/renumbered-content";
import { estimateLessonMs, newSession, planNext, type Session } from "@/domain/planner";

const MIN = 60_000;
const LESSON_U02 = PLANNER_CONTENT.units[1]!.lessons[0]!;
// 60 s + 3 items × (15 s + 2 × 10 s default per review).
const U02_ESTIMATE_MS = 165_000;
const FINISHED = { "u01-1": "2026-09-20", "u01-2": "2026-09-21", "u02-1": "2026-09-22" };
const DIALOGUE_DONE = { "u01-dialogue": { day: "2026-09-25", score: 1, of: 1 } };

const learning = (dueAtMs: number | null): CardState =>
  card({
    state: "learning",
    step: 0,
    stabilityDays: null,
    difficulty: null,
    lastReviewAtMs: null,
    reps: 0,
    dueAtMs,
  });

// Unit 1 introduced and settled (nothing due for a week), so u02-1 is next and fits the load.
function unit1Done(cards: Record<string, CardState> = {}): ProgressState {
  const settled = Object.fromEntries(UNIT1_ITEMS.map((id) => [id, card()]));
  return progress({
    lessons: { "u01-1": "2026-09-20", "u01-2": "2026-09-21" },
    cards: { ...settled, ...cards },
  });
}

// Every lesson and the dialogue done: only cards and extras are left.
const finished = (cards: Record<string, CardState>): ProgressState =>
  progress({ lessons: FINISHED, dialogues: DIALOGUE_DONE, cards });

const REVIEW = newSession(NOW, { kind: "review" });
const LESSON = newSession(NOW, { kind: "lesson" });

const plan = (state: ProgressState, session: Session = REVIEW, nowMs = NOW) =>
  planNext(PLANNER_CONTENT, state, session, nowMs, OFFSET);

// Review modes vary per session and card (tested with the extras), so only these fields.
const cardPick = (id: string) => ({ kind: "card", id, isExtra: false });

describe("estimateLessonMs", () => {
  it("allows a minute plus a look and two answers per live item", () => {
    expect(estimateLessonMs(LESSON_U02, progress())).toBe(U02_ESTIMATE_MS);
    expect(estimateLessonMs(LESSON_U02, progress({ recentAnswerMs: [5_000] }))).toBe(135_000);
    // u01-2 has 5 live items and a removed one.
    expect(estimateLessonMs(PLANNER_CONTENT.units[0]!.lessons[1]!, progress())).toBe(235_000);
  });
});

describe("planNext", () => {
  it("puts the earliest due learning card before due reviews, counting what is due at the start", () => {
    const state = unit1Done({
      "u01-w0": card({ dueAtMs: NOW }),
      "u01-gone": learning(NOW - 60 * MIN),
      "u02-kohv": learning(NOW - MIN),
      "u02-tee": learning(NOW - 1_000),
      "u02-vesi": learning(null),
    });
    const result = plan(state);
    expect(result.activity).toMatchObject(cardPick("u02-kohv"));
    // u01-w0, u02-kohv and u02-tee; not the removed item nor the card without a due time.
    expect(result.session).toEqual({ ...REVIEW, dueAtStart: 3 });
    expect(plan(state, result.session).session).toBe(result.session);
  });

  it("starts the next lesson in a lesson session, with reviews and learning cards due", () => {
    const state = unit1Done({ "u01-w0": card({ dueAtMs: NOW }), "u01-w9": learning(NOW - MIN) });
    expect(plan(state, LESSON)).toEqual({
      activity: { kind: "lesson", lesson: LESSON_U02 },
      session: LESSON,
    });
  });

  it("introduces one lesson per lesson session", () => {
    // u01-2's sound drill is done and its cards settled: nothing of it is left.
    const session: Session = { ...LESSON, lessons: ["u01-2"], soundDone: new Set(["s:length"]) };
    expect(plan(unit1Done(), session).activity).toBeNull();
  });

  it("does not start a lesson held back by the unit gate", () => {
    const state = progress({
      lessons: { "u01-1": "2026-09-20", "u01-2": "2026-09-21" },
      dialogues: DIALOGUE_DONE,
    });
    // As units 4 and 5: in units 1 to 3 the day's first lesson skips the gate.
    expect(planNext(LATE_CONTENT, state, LESSON, NOW, OFFSET).activity).toBeNull();
  });

  describe("due reviews", () => {
    const aged = (days: number): CardState =>
      card({ dueAtMs: NOW, lastReviewAtMs: NOW - days * DAY_MS });

    it("picks the most forgotten first", () => {
      const state = finished({ "u01-w6": aged(1), "u01-w0": aged(9), "u01-w5": aged(5) });
      expect(plan(state).activity).toMatchObject(cardPick("u01-w0"));
    });

    it("skips the last topic among the five weakest", () => {
      const state = finished({ "u01-w0": aged(9), "u01-w5": aged(5) });
      const session = { ...REVIEW, lastTopic: "t:people" };
      expect(plan(state, session).activity).toMatchObject(cardPick("u01-w5"));
    });

    it("treats an item without a topic as repeating an unset last topic", () => {
      // Old behaviour: topicOf is null and lastTopic starts null, so they match.
      const state = finished({ "u01-w5": aged(9), "u01-w0": aged(5) });
      expect(plan(state).activity).toMatchObject(cardPick("u01-w0"));
    });

    it("falls back to the most forgotten when the five weakest all repeat the topic", () => {
      const state = finished({
        "u01-w5": aged(1),
        "u01-w0": aged(9),
        "u01-w1": aged(8),
        "u01-w2": aged(7),
        "u01-w3": aged(6),
        "u01-w4": aged(5),
      });
      const session = { ...REVIEW, lastTopic: "t:people" };
      expect(plan(state, session).activity).toMatchObject(cardPick("u01-w0"));
    });

    it("counts a card as due until 4 am local on the next day", () => {
      const dueAt = (ms: number) =>
        finished({ "u01-w0": card({ dueAtMs: ms, lastReviewAtMs: NOW - 9 * DAY_MS }) });
      // 03:59 on 1 October in Tallinn still belongs to 30 September.
      expect(plan(dueAt(Date.UTC(2026, 9, 1, 0, 59))).activity).toMatchObject(cardPick("u01-w0"));
      // 04:00 is the next day, so it is only offered as a leftover.
      expect(plan(dueAt(Date.UTC(2026, 9, 1, 1, 0))).activity).toMatchObject({
        id: "u01-w0",
        isExtra: true,
      });
    });

    it("ignores cards of removed items", () => {
      const state = finished({ "u01-gone": card({ dueAtMs: NOW }) });
      expect(plan(state).activity).toBeNull();
    });
  });

  it("learns ahead a learning card due within 20 minutes, not 21", () => {
    expect(plan(finished({ "u02-kohv": learning(NOW + 20 * MIN) })).activity).toMatchObject(
      cardPick("u02-kohv"),
    );
    expect(plan(finished({ "u02-kohv": learning(NOW + 21 * MIN) })).activity).toBeNull();
  });

  it("never mutates its inputs", () => {
    const state = deepFreeze(unit1Done({ "u01-w0": card({ dueAtMs: NOW }) }));
    const content = deepFreeze(structuredClone(PLANNER_CONTENT));
    for (const session of [deepFreeze(REVIEW), deepFreeze(LESSON)]) {
      expect(() => planNext(content, state, session, NOW, OFFSET)).not.toThrow();
      expect(session.dueAtStart).toBeNull();
    }
  });

  it("never mutates its inputs when planning leftovers", () => {
    const content = deepFreeze(structuredClone(PLANNER_CONTENT));
    const state = deepFreeze(
      progress({
        lessons: FINISHED,
        dialogues: DIALOGUE_DONE,
        cards: { "u01-w5": card({ lastReviewAtMs: NOW - 9 * DAY_MS }) },
        tags: { "g:case": { accuracy: 0.3, count: 10 }, "s:length": { accuracy: 0.9, count: 10 } },
      }),
    );
    const weakSpot = deepFreeze(REVIEW);
    const soundTurn = deepFreeze({ ...REVIEW, extraCount: 5 });
    expect(planNext(content, state, weakSpot, NOW, OFFSET).activity).toMatchObject({
      id: "u01-w5",
      focus: "g:case",
    });
    expect(planNext(content, state, soundTurn, NOW, OFFSET).activity).toMatchObject({
      kind: "sound",
    });
    expect(weakSpot.extraCount).toBe(0);
    expect(soundTurn.extraCount).toBe(5);
  });
});
