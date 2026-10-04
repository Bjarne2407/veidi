import { describe, expect, it } from "vitest";

import type { CardState } from "@/contracts/progress";
import {
  card,
  NOW,
  PLANNER_CONTENT,
  progress,
  UNIT1_ITEMS,
} from "@/domain/__fixtures__/planner-content";
import { LEARN_AHEAD_MS, newSession, REVIEW_BATCH, type Session } from "@/domain/planner";

import { sessionProgress, testCount } from "./session-progress";

const MINUTE_MS = 60_000;
// u01-2's live items; its removed u01-gone has a card but never counts.
const U01_2 = UNIT1_ITEMS.slice(5);

const learning = (dueAtMs: number | null): CardState =>
  card({ state: "learning", step: 1, stabilityDays: 0.5, dueAtMs });

const lessonSession = (lessons: string[] = ["u01-2"]): Session => ({
  ...newSession(NOW, { kind: "lesson" }),
  lessons,
});

describe("the meter of a lesson", () => {
  it("is empty while the lesson's intro is on screen", () => {
    expect(sessionProgress(lessonSession([]), PLANNER_CONTENT, progress(), NOW)).toBe(0);
  });

  it("fills by the lesson's cards that left learning or are due later than learn-ahead", () => {
    const [graduated, later, soon, now, ...rest] = U01_2;
    const state = progress({
      cards: {
        [graduated!]: card(),
        [later!]: learning(NOW + LEARN_AHEAD_MS + MINUTE_MS),
        [soon!]: learning(NOW + LEARN_AHEAD_MS),
        [now!]: learning(NOW),
        ...Object.fromEntries(rest.map((id) => [id, learning(NOW)])),
        "u01-gone": card(),
        // Another lesson's card, done, does not count for this one.
        "u01-w0": card(),
      },
    });
    expect(sessionProgress(lessonSession(), PLANNER_CONTENT, state, NOW)).toBeCloseTo(
      2 / U01_2.length,
    );
  });

  it("is full when every live card of the lesson is done", () => {
    const state = progress({ cards: Object.fromEntries(U01_2.map((id) => [id, card()])) });
    expect(sessionProgress(lessonSession(), PLANNER_CONTENT, state, NOW)).toBe(1);
  });
});

describe("the meter of a practice", () => {
  const session = (answers: number): Session => ({
    ...newSession(NOW, { kind: "practice", lessonId: "u01-2" }),
    answers,
  });
  const state = progress({
    cards: { ...Object.fromEntries(U01_2.map((id) => [id, card()])), "u01-gone": card() },
  });

  it("fills by answers over the lesson's live cards", () => {
    expect(sessionProgress(session(0), PLANNER_CONTENT, state, NOW)).toBe(0);
    expect(sessionProgress(session(2), PLANNER_CONTENT, state, NOW)).toBeCloseTo(2 / U01_2.length);
    expect(sessionProgress(session(U01_2.length), PLANNER_CONTENT, state, NOW)).toBe(1);
  });
});

describe("the meter of a review", () => {
  const review = (dueAtStart: number | null, answers: number): Session => ({
    ...newSession(NOW, { kind: "review" }),
    dueAtStart,
    answers,
  });
  const meter = (dueAtStart: number | null, answers: number) =>
    sessionProgress(review(dueAtStart, answers), PLANNER_CONTENT, progress(), NOW);

  it("fills by answers over the cards due at its start", () => {
    expect(meter(8, 2)).toBeCloseTo(2 / 8);
    expect(meter(8, 8)).toBe(1);
  });

  it("counts at most a batch of due cards", () => {
    expect(meter(45, 15)).toBeCloseTo(15 / REVIEW_BATCH);
    expect(meter(45, REVIEW_BATCH)).toBe(1);
  });

  it("fills by answers over a batch when nothing was due at its start (leftovers)", () => {
    expect(meter(0, 6)).toBeCloseTo(6 / REVIEW_BATCH);
  });

  it("is empty before its first plan and never goes past full", () => {
    expect(meter(null, 0)).toBe(0);
    expect(meter(4, 9)).toBe(1);
  });

  it("does not move with the clock", () => {
    const session = review(8, 2);
    const later = sessionProgress(session, PLANNER_CONTENT, progress(), NOW + 99 * MINUTE_MS);
    expect(later).toBe(sessionProgress(session, PLANNER_CONTENT, progress(), NOW));
  });
});

describe("the count and meter of a test", () => {
  const questions = Array.from({ length: 20 }, (_, i) => ({
    id: `q${String(i)}`,
    mode: "produce" as const,
  }));
  const session = (answers: number, asked = questions): Session => ({
    ...newSession(NOW, { kind: "test", unit: 1, mode: "gate" }),
    answers,
    questions: asked,
  });

  it("counts the answers over the 20 questions", () => {
    expect(testCount(session(7))).toEqual({ done: 7, of: 20 });
  });

  it("fills the meter by answers over the questions", () => {
    expect(sessionProgress(session(7), PLANNER_CONTENT, progress(), NOW)).toBeCloseTo(0.35);
    expect(sessionProgress(session(20), PLANNER_CONTENT, progress(), NOW)).toBe(1);
  });

  it("counts over the sample's own length when a unit has fewer than 20 phrases", () => {
    expect(testCount(session(3, questions.slice(0, 12)))).toEqual({ done: 3, of: 12 });
  });

  it("has no count before the questions are set, or for other kinds", () => {
    expect(testCount({ ...session(0), questions: null })).toBeNull();
    expect(testCount(lessonSession())).toBeNull();
  });
});
