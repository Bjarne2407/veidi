// Plan 51: a `review` session never starts a lesson. Learning due, reviews
// due, a waiting dialogue, then the end, at most REVIEW_BATCH answers; with
// nothing due at its start, the leftovers up to the same batch.
import { describe, expect, it } from "vitest";

import type { CardState, ProgressState } from "@/contracts/progress";
import { FIRST_DAY_CONTENT, FIRST_DAY_ITEMS } from "@/domain/__fixtures__/first-day-content";
import { FIRST_DAY_START } from "@/domain/__fixtures__/first-day-learner";
import { type KindMove, type KindRun, runKind } from "@/domain/__fixtures__/kind-session";
import {
  card,
  DAY_MS,
  NOW,
  OFFSET,
  PLANNER_CONTENT,
  progress,
  UNIT1_ITEMS,
} from "@/domain/__fixtures__/planner-content";
import { BATCH_CONTENT, BATCH_PROGRESS, DUE_IDS } from "@/domain/__fixtures__/review-batch-content";
import { LEARN_AHEAD_MS, newSession, planNext, REVIEW_BATCH } from "@/domain/planner";
import { emptyState } from "@/domain/reducer";
import { lessonStatus } from "@/domain/stats";

const FIRST_DAY_OFFSET = 180;
const DIALOGUE_DONE = { "u01-dialogue": { day: "2026-09-25", score: 1, of: 1 } };
const UNIT1_DONE = { "u01-1": "2026-09-20", "u01-2": "2026-09-21" };
const UNIT1_PASSED = { "1": { lastDay: "2026-09-22", passed: true } };

const cardRefs = (moves: readonly KindMove[]): string[] =>
  moves.filter((m) => m.kind === "card").map((m) => m.ref);

// Reviewed `days` ago with S = 10, due in a week: a leftover once recall drops.
const aged = (days: number): CardState =>
  card({ lastReviewAtMs: NOW - days * DAY_MS, dueAtMs: NOW + 7 * DAY_MS });

// Unit 1 introduced, its dialogue played and its test passed, u02-1 open; `due`
// of its cards due now, the rest leftovers.
function unit1(due: readonly string[]): ProgressState {
  const cards = Object.fromEntries(
    UNIT1_ITEMS.map((id) => [id, due.includes(id) ? card({ dueAtMs: NOW }) : aged(9)]),
  );
  return progress({ lessons: UNIT1_DONE, dialogues: DIALOGUE_DONE, cards, tests: UNIT1_PASSED });
}

const review = (state: ProgressState, startMs = NOW, content = PLANNER_CONTENT): KindRun =>
  runKind({ content, progress: state, startMs, offsetMin: OFFSET, kind: { kind: "review" } });

describe("a review session and lessons", () => {
  it.each([
    ["with due cards", ["u01-w0", "u01-w5"]],
    ["with only leftovers, run to their end", []],
  ])("never returns a lesson with one available, %s", (_, due) => {
    const state = unit1(due);
    expect(lessonStatus(PLANNER_CONTENT, state, NOW, OFFSET)).toMatchObject({
      ok: true,
      lesson: { id: "u02-1" },
    });
    const run = review(state);
    expect(run.moves.length).toBeGreaterThan(0);
    expect(run.moves.filter((m) => m.kind === "lesson")).toEqual([]);
    expect(run.ended).toBe(true);
  });
});

describe("a review session's batch", () => {
  it(`ends after ${REVIEW_BATCH} answers with 45 due, and a fresh review returns the rest`, () => {
    const first = review(BATCH_PROGRESS, NOW, BATCH_CONTENT);
    expect(cardRefs(first.moves)).toHaveLength(REVIEW_BATCH);
    expect(first.session.answers).toBe(REVIEW_BATCH);
    expect(first.ended).toBe(true);
    const rest = DUE_IDS.filter((id) => !cardRefs(first.moves).includes(id));
    expect(rest).toHaveLength(45 - REVIEW_BATCH);
    const next = review(first.progress, first.endMs + 10_000, BATCH_CONTENT);
    expect(cardRefs(next.moves).toSorted()).toEqual(rest.toSorted());
    expect(next.moves.every((m) => m.kind === "card" && !m.isExtra)).toBe(true);
  });

  it("ends a review with leftovers after the same batch", () => {
    const first = review(BATCH_PROGRESS, NOW, BATCH_CONTENT);
    // A week later every card is a leftover, none due.
    const later = { ...first.progress, cards: { ...first.progress.cards } };
    for (const id of DUE_IDS) later.cards[id] = aged(9);
    const run = review(later, NOW, BATCH_CONTENT);
    expect(run.session.dueAtStart).toBe(0);
    expect(cardRefs(run.moves)).toHaveLength(REVIEW_BATCH);
    expect(run.moves.every((m) => m.kind !== "card" || m.isExtra)).toBe(true);
  });
});

describe("a review session's end", () => {
  it("returns no weak-spot card after the last due one", () => {
    const run = review(unit1(["u01-w0"]));
    expect(run.moves).toEqual([expect.objectContaining({ kind: "card", ref: "u01-w0" })]);
    expect(run.ended).toBe(true);
  });

  it("returns a waiting dialogue after the due cards, then ends", () => {
    const state = { ...unit1(["u01-w0"]), dialogues: {} };
    expect(review(state).moves.map((m) => `${m.kind}:${m.ref}`)).toEqual([
      "card:u01-w0",
      "dialogue:u01-dialogue",
    ]);
  });

  it("returns a weak-spot card when it starts with only leftovers", () => {
    const session = newSession(NOW, { kind: "review" });
    const plan = planNext(PLANNER_CONTENT, unit1([]), session, NOW, OFFSET);
    expect(plan.activity).toMatchObject({ kind: "card", isExtra: true });
    expect(plan.session.dueAtStart).toBe(0);
  });

  it("returns no activity at once with nothing due and no leftovers", () => {
    const settled = Object.fromEntries(UNIT1_ITEMS.map((id) => [id, aged(0)]));
    const state = progress({ lessons: UNIT1_DONE, dialogues: DIALOGUE_DONE, cards: settled });
    const plan = planNext(PLANNER_CONTENT, state, newSession(NOW, { kind: "review" }), NOW, OFFSET);
    expect(plan.activity).toBeNull();
  });
});

describe("a review after a lesson session left early", () => {
  it("returns that lesson's learning cards, and home's next lesson is the one after", () => {
    const left = runKind({
      content: FIRST_DAY_CONTENT,
      progress: emptyState(),
      startMs: FIRST_DAY_START,
      offsetMin: FIRST_DAY_OFFSET,
      kind: { kind: "lesson" },
      leaveAfter: 3,
    });
    expect(cardRefs(left.moves)).toHaveLength(3);
    const startMs = left.endMs + LEARN_AHEAD_MS + 60_000;
    expect(lessonStatus(FIRST_DAY_CONTENT, left.progress, startMs, FIRST_DAY_OFFSET)).toMatchObject(
      { ok: true, lesson: { id: "u01-2" } },
    );
    const run = runKind({
      content: FIRST_DAY_CONTENT,
      progress: left.progress,
      startMs,
      offsetMin: FIRST_DAY_OFFSET,
      kind: { kind: "review" },
    });
    expect(run.moves.filter((m) => m.kind === "lesson")).toEqual([]);
    expect(new Set(cardRefs(run.moves))).toEqual(new Set(FIRST_DAY_ITEMS["u01-1"]));
  });
});
