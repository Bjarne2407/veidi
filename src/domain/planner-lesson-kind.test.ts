// Plan 51: a `lesson` session introduces the next lesson, shows its cards until
// each had its second showing (a wrong one comes back), then ends. No review,
// no other lesson's card, no clock.
import { describe, expect, it } from "vitest";

import type { ProgressState } from "@/contracts/progress";
import { FIRST_DAY_CONTENT, FIRST_DAY_ITEMS } from "@/domain/__fixtures__/first-day-content";
import { createLearner, FIRST_DAY_START } from "@/domain/__fixtures__/first-day-learner";
import { type KindMove, type KindRun, runKind } from "@/domain/__fixtures__/kind-session";
import {
  card,
  NOW,
  OFFSET,
  PLANNER_CONTENT,
  progress,
} from "@/domain/__fixtures__/planner-content";
import { LEARN_AHEAD_MS, newSession, planNext } from "@/domain/planner";
import { emptyState } from "@/domain/reducer";
import { lessonStatus } from "@/domain/stats";

const DAY_MS = 86_400_000;
const FIRST_DAY_OFFSET = 180;
const LESSON1 = FIRST_DAY_ITEMS["u01-1"];

const cardRefs = (moves: readonly KindMove[]): string[] =>
  moves.filter((m) => m.kind === "card").map((m) => m.ref);

const showings = (moves: readonly KindMove[]): Map<string, number> => {
  const counts = new Map<string, number>();
  for (const ref of cardRefs(moves)) counts.set(ref, (counts.get(ref) ?? 0) + 1);
  return counts;
};

// The meter of a lesson session is full: each of its cards left learning or is due later than learn-ahead.
const isLessonDone = (run: KindRun, ids: readonly string[]): boolean =>
  ids.every((id) => {
    const c = run.progress.cards[id];
    return c?.state === "review" || (c?.dueAtMs ?? 0) > run.endMs + LEARN_AHEAD_MS;
  });

const lessonRun = (fields: Partial<Parameters<typeof runKind>[0]> = {}): KindRun =>
  runKind({
    content: FIRST_DAY_CONTENT,
    progress: emptyState(),
    startMs: FIRST_DAY_START,
    offsetMin: FIRST_DAY_OFFSET,
    kind: { kind: "lesson" },
    ...fields,
  });

describe("a lesson session on the first-day fixture", () => {
  it("introduces lesson 1, shows each of its cards twice and ends", () => {
    const run = createLearner().session({ kind: "lesson" });
    expect(run.moves.filter((m) => m.kind === "lesson").map((m) => m.ref)).toEqual(["u01-1"]);
    const counts = showings(run.moves);
    expect([...counts.keys()].toSorted()).toEqual(LESSON1);
    expect([...counts.values()].every((n) => n === 2)).toBe(true);
    expect(run.moves.at(-1)?.kind).toBe("card");
  });

  it("shows no review and no other lesson's card, with lesson 1's reviews due", () => {
    const learner = createLearner();
    learner.session({ kind: "lesson" });
    learner.wait(3 * DAY_MS);
    const before = learner.progress();
    const due = LESSON1.filter((id) => (before.cards[id]?.dueAtMs ?? Infinity) <= learner.nowMs());
    expect(due.length).toBeGreaterThan(0);
    const run = learner.session({ kind: "lesson" });
    expect(run.moves[0]).toMatchObject({ kind: "lesson", ref: "u01-2" });
    expect(new Set(cardRefs(run.moves))).toEqual(new Set(FIRST_DAY_ITEMS["u01-2"]));
    expect([...showings(run.moves).values()].every((n) => n === 2)).toBe(true);
  });

  it("shows no card of a lesson left early, though its learning cards are due", () => {
    const left = lessonRun({ leaveAfter: 3 });
    const startMs = left.endMs + 60_000;
    const due = LESSON1.filter((id) => (left.progress.cards[id]?.dueAtMs ?? Infinity) <= startMs);
    expect(due.length).toBeGreaterThan(0);
    const run = lessonRun({ progress: left.progress, startMs });
    expect(run.moves[0]).toMatchObject({ kind: "lesson", ref: "u01-2" });
    expect(new Set(cardRefs(run.moves))).toEqual(new Set(FIRST_DAY_ITEMS["u01-2"]));
  });

  it("brings a card answered Again back and still ends with every card done", () => {
    // The third answer, u01-1-03's first showing, is wrong.
    const run = lessonRun({ isWrong: (n) => n === 2 });
    const counts = showings(run.moves);
    expect(counts.get("u01-1-03")).toBeGreaterThan(2);
    expect([...counts.keys()].toSorted()).toEqual(LESSON1);
    expect(run.ended).toBe(true);
    expect(isLessonDone(run, LESSON1)).toBe(true);
  });

  it("brings the last card back when it is answered Again, and ends after it", () => {
    const plain = lessonRun();
    const lastAnswer = cardRefs(plain.moves).length - 1;
    const lastCard = plain.moves.at(-1)?.ref;
    const run = lessonRun({ isWrong: (n) => n === lastAnswer });
    const after = cardRefs(run.moves).slice(lastAnswer + 1);
    expect(after.length).toBeGreaterThan(0);
    expect(after.every((ref) => ref === lastCard)).toBe(true);
    expect(run.ended).toBe(true);
    expect(isLessonDone(run, LESSON1)).toBe(true);
  });

  it("is the same session on every run", () => {
    expect(lessonRun({ isWrong: (n) => n === 2 })).toEqual(lessonRun({ isWrong: (n) => n === 2 }));
  });
});

describe("a lesson session without a lesson to start", () => {
  it("returns no activity at once when every lesson is introduced", () => {
    const state: ProgressState = progress({
      lessons: { "u01-1": "2026-09-20", "u01-2": "2026-09-21", "u02-1": "2026-09-22" },
      cards: { "u01-w0": card({ dueAtMs: NOW }) },
    });
    expect(lessonStatus(PLANNER_CONTENT, state, NOW, OFFSET).ok).toBe(false);
    const session = newSession(NOW, { kind: "lesson" });
    expect(planNext(PLANNER_CONTENT, state, session, NOW, OFFSET)).toEqual({
      activity: null,
      session,
    });
  });
});
