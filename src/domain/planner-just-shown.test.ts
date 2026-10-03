// Plan 48 step 3: the same card never comes twice in a row through
// learn-ahead. "Just shown" is the card with the latest review in the
// progress, so it holds across "keep going" (a fresh session).
import { describe, expect, it } from "vitest";

import type { CardState, ProgressState } from "@/contracts/progress";
import {
  answerEvent,
  card,
  NOW,
  OFFSET,
  PLANNER_CONTENT,
  progress,
} from "@/domain/__fixtures__/planner-content";
import { newSession, planNext, type Session } from "@/domain/planner";
import { apply } from "@/domain/reducer";

const MIN = 60_000;
const FINISHED = { "u01-1": "2026-09-20", "u01-2": "2026-09-21", "u02-1": "2026-09-22" };
const DIALOGUE_DONE = { "u01-dialogue": { day: "2026-09-25", score: 1, of: 1 } };
// Twenty seconds after the answer.
const LATER = NOW + 20_000;

// Every lesson and the dialogue done, then `cards`, then a wrong answer to
// u02-kohv at NOW: it relearns, due in 10 minutes.
function afterLapse(cards: Record<string, CardState> = {}): ProgressState {
  const before = progress({
    lessons: FINISHED,
    dialogues: DIALOGUE_DONE,
    cards: { "u02-kohv": card({ dueAtMs: NOW }), ...cards },
  });
  return apply(before, answerEvent("u02-kohv", "produce", "wrong", 1, NOW), PLANNER_CONTENT);
}

// The review that showed u02-kohv, and a fresh one from the same progress.
const sessions: [string, Session][] = [
  [
    "the same session",
    { ...newSession(NOW - MIN, { kind: "review" }), seen: new Set(["u02-kohv"]) },
  ],
  ['a "keep going" round', newSession(LATER, { kind: "review" })],
];

const plan = (state: ProgressState, session: Session, nowMs = LATER) =>
  planNext(PLANNER_CONTENT, state, session, nowMs, OFFSET).activity;

describe("planNext: the card just shown", () => {
  it("is relearning, due in 10 minutes, after the wrong answer", () => {
    expect(afterLapse().cards["u02-kohv"]).toMatchObject({
      state: "relearning",
      dueAtMs: NOW + 10 * MIN,
      lastReviewAtMs: NOW,
    });
  });

  describe.each(sessions)("in %s", (_, session) => {
    it("ends rather than learn ahead to it", () => {
      expect(plan(afterLapse(), session)).toBeNull();
    });

    it("lets another card due soon come first", () => {
      // Without the rule u02-kohv would come first: its hashed rank is lower.
      const vesi = card({ state: "learning", step: 1, dueAtMs: NOW + 15 * MIN, reps: 1 });
      expect(plan(afterLapse({ "u02-vesi": vesi }), session)).toMatchObject({
        kind: "card",
        id: "u02-vesi",
      });
    });

    it("returns it again once it is due now", () => {
      expect(plan(afterLapse(), session, NOW + 10 * MIN)).toMatchObject({
        kind: "card",
        id: "u02-kohv",
      });
    });
  });

  describe("in a fresh review", () => {
    const due = (state: ProgressState, nowMs = LATER) =>
      planNext(PLANNER_CONTENT, state, newSession(nowMs, { kind: "review" }), nowMs, OFFSET).session
        .dueAtStart;

    it("does not count it as due while learn-ahead would skip it", () => {
      expect(due(afterLapse())).toBe(0);
    });

    it("counts it once it is due now, and another card due soon either way", () => {
      expect(due(afterLapse(), NOW + 10 * MIN)).toBe(1);
      const vesi = card({ state: "learning", step: 1, dueAtMs: NOW + 15 * MIN, reps: 1 });
      expect(due(afterLapse({ "u02-vesi": vesi }))).toBe(1);
    });
  });
});
