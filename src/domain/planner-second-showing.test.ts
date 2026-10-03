// Plan 48 step 2: a second showing never replays the lesson in its order.
// Learning cards never answered keep the lesson's order; answered ones come in
// an order hashed from id and reps, one off the last topic first.
import { describe, expect, it } from "vitest";

import type { CardState, ProgressState } from "@/contracts/progress";
import {
  card,
  NOW,
  OFFSET,
  PLANNER_CONTENT,
  progress,
} from "@/domain/__fixtures__/planner-content";
import { newSession, planNext, type Session } from "@/domain/planner";

const MIN = 60_000;
const FINISHED = { "u01-1": "2026-09-20", "u01-2": "2026-09-21", "u02-1": "2026-09-22" };
const DIALOGUE_DONE = { "u01-dialogue": { day: "2026-09-25", score: 1, of: 1 } };
// u01-w0 to u01-w4 are t:people, the u02 items t:food.
const PEOPLE = ["u01-w0", "u01-w1", "u01-w2", "u01-w3", "u01-w4"];

// No review time, so no card here is the one just shown (step 3's rule has its own tests).
const learning = (dueAtMs: number, reps: number): CardState =>
  card({
    state: "learning",
    step: reps ? 1 : 0,
    stabilityDays: null,
    difficulty: null,
    lastReviewAtMs: null,
    dueAtMs,
    reps,
  });

// Every lesson and the dialogue done: only these cards are left.
const finished = (cards: Record<string, CardState>): ProgressState =>
  progress({ lessons: FINISHED, dialogues: DIALOGUE_DONE, cards });

// The ids the planner picks one after another, each card dropped once picked,
// all in the same session.
function picks(state: ProgressState, session: Session, nowMs = NOW): string[] {
  const order: string[] = [];
  let cards = state.cards;
  for (;;) {
    const { activity } = planNext(PLANNER_CONTENT, { ...state, cards }, session, nowMs, OFFSET);
    if (activity?.kind !== "card" || activity.isExtra) return order;
    order.push(activity.id);
    cards = Object.fromEntries(Object.entries(cards).filter(([id]) => id !== activity.id));
  }
}

const dueBy = (ids: readonly string[], reps: number, fromMs: number): Record<string, CardState> =>
  Object.fromEntries(ids.map((id, n) => [id, learning(fromMs + n * MIN, reps)]));

describe("planNext: the order of learning cards", () => {
  it("keeps first showings in the lesson's order", () => {
    const state = finished(dueBy(["u02-kohv", "u02-tee", "u02-vesi"], 0, NOW - 3 * MIN));
    const session = { ...newSession(NOW, { kind: "review" }), lastTopic: "t:people" };
    expect(picks(state, session)).toEqual(["u02-kohv", "u02-tee", "u02-vesi"]);
  });

  it("mixes answered cards due now, one off the last topic first", () => {
    const state = finished({
      ...dueBy(PEOPLE, 1, NOW - 10 * MIN),
      "u02-kohv": learning(NOW - MIN, 1),
    });
    const session = { ...newSession(NOW, { kind: "review" }), lastTopic: "t:people" };
    const order = picks(state, session);
    expect(order[0]).toBe("u02-kohv");
    expect(order.slice(1)).not.toEqual(PEOPLE);
    expect(order.slice(1).toSorted()).toEqual(PEOPLE);
    expect(picks(state, session)).toEqual(order);
  });

  it("mixes answered cards due soon the same way", () => {
    const state = finished(dueBy(PEOPLE, 1, NOW + MIN));
    const order = picks(state, { ...newSession(NOW, { kind: "review" }), lastTopic: "t:people" });
    expect(order).not.toEqual(PEOPLE);
    expect(order.toSorted()).toEqual(PEOPLE);
  });

  it("returns the never-answered cards of a pick first, due now or due soon", () => {
    const session = newSession(NOW, { kind: "review" });
    const now = { ...dueBy(PEOPLE.slice(0, 2), 2, NOW - 5 * MIN), ...dueBy(["u02-tee"], 0, NOW) };
    expect(picks(finished(now), session)[0]).toBe("u02-tee");
    const soon = {
      ...dueBy(PEOPLE.slice(0, 2), 2, NOW + MIN),
      ...dueBy(["u02-tee"], 0, NOW + 5 * MIN),
    };
    expect(picks(finished(soon), session)[0]).toBe("u02-tee");
  });

  it("puts a card due now before one only due soon, answered or not", () => {
    const state = finished({ "u02-tee": learning(NOW + MIN, 0), "u01-w1": learning(NOW, 3) });
    expect(picks(state, newSession(NOW, { kind: "review" }))).toEqual(["u01-w1", "u02-tee"]);
  });
});
