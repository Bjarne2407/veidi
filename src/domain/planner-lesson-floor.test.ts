// Decision P4, the lesson floor: a lesson that is overdue (5 practised days
// without a new one, see lessonStatus) is offered as home's new lesson and
// starts a lesson session whatever the load check says, never past a unit test
// that isn't passed (P4 as amended 2026-10-03). A review never starts it (P4
// as amended 2026-10-02). Today is 2026-09-30 (NOW).
import { describe, expect, it } from "vitest";

import type { CardState, DayState, ProgressState } from "@/contracts/progress";
import {
  card,
  day,
  DAY_MS,
  NOW,
  OFFSET,
  PLANNER_CONTENT,
  progress,
  UNIT1_ITEMS,
} from "@/domain/__fixtures__/planner-content";
import { newSession, planNext, type Session } from "@/domain/planner";
import { lessonStatus } from "@/domain/stats";

const MIN = 60_000;
const LESSON_U02 = PLANNER_CONTENT.units[1]!.lessons[0]!;
const START_U02 = { kind: "lesson", lesson: LESSON_U02 };
const UNIT1_DONE = { "u01-1": "2026-09-19", "u01-2": "2026-09-20" };
const UNIT1_PASSED = { "1": { lastDay: "2026-09-21", passed: true } };

const practisedOn = (...keys: string[]): Record<string, DayState> =>
  Object.fromEntries(keys.map((key) => [key, day({ practiceMs: 10 * MIN, reviews: 30 })]));

const FOUR_DAYS = ["2026-09-26", "2026-09-27", "2026-09-28", "2026-09-29"];
const FIVE_DAYS = ["2026-09-25", ...FOUR_DAYS];

// Unit 1 introduced and its test passed (or `tests`), one review due now, and
// practice on `days` since its last lesson.
function unit1Done(
  days: readonly string[],
  cards: Record<string, CardState> = {},
  lessons: Record<string, string> = UNIT1_DONE,
  tests: ProgressState["tests"] = UNIT1_PASSED,
): ProgressState {
  const unit1 = Object.fromEntries(UNIT1_ITEMS.map((id) => [id, card()]));
  return progress({
    lessons,
    tests,
    days: practisedOn(...days),
    cards: { ...unit1, "u01-w0": card({ dueAtMs: NOW }), ...cards },
  });
}

// Held back by load: 60 s per review and 10 minutes a day leave room for 8
// reviews a day; six cards due in three days plus u02-1's 3 items project 9.
function loaded(days: readonly string[], lessons: Record<string, string> = UNIT1_DONE) {
  const due = { dueAtMs: NOW + 3 * DAY_MS };
  const cards = Object.fromEntries(UNIT1_ITEMS.slice(1, 7).map((id) => [id, card(due)]));
  return { ...unit1Done(days, cards, lessons), recentAnswerMs: [60_000] };
}

const LESSON: Session = newSession(NOW, { kind: "lesson" });
const REVIEW: Session = newSession(NOW, { kind: "review" });

const plan = (state: ProgressState, session: Session) =>
  planNext(PLANNER_CONTENT, state, session, NOW, OFFSET);
const status = (state: ProgressState) => lessonStatus(PLANNER_CONTENT, state, NOW, OFFSET);

const DUE_REVIEW = { kind: "card", id: "u01-w0", isExtra: false };

describe("planNext: a new lesson at least every 5 practised days", () => {
  it("starts an overdue lesson in a lesson session", () => {
    expect(plan(unit1Done(FIVE_DAYS), LESSON).activity).toEqual(START_U02);
  });

  it("starts an overdue lesson the load check would hold back", () => {
    expect(status(loaded(FIVE_DAYS))).toMatchObject({ ok: true, overdue: true });
    expect(plan(loaded(FIVE_DAYS), LESSON).activity).toEqual(START_U02);
  });

  it("does not start an overdue lesson while the unit test before it isn't passed", () => {
    const state = unit1Done(FIVE_DAYS, {}, UNIT1_DONE, {});
    expect(status(state)).toEqual({ ok: false, reason: "test", unit: 1 });
    expect(plan(state, LESSON).activity).toBeNull();
  });

  it("starts an overdue lesson an hour after the lesson session's start", () => {
    const late = newSession(NOW - 60 * MIN, { kind: "lesson" });
    expect(plan(loaded(FIVE_DAYS), late).activity).toEqual(START_U02);
  });

  it("returns no lesson in a review while lessonStatus says it is overdue", () => {
    const state = loaded(FIVE_DAYS);
    expect(status(state)).toMatchObject({ ok: true, overdue: true, lesson: { id: "u02-1" } });
    expect(plan(state, REVIEW).activity).toMatchObject(DUE_REVIEW);
  });

  it("returns a due learning card in a review before due reviews, with a lesson overdue", () => {
    const relearning = card({ state: "relearning", step: 0, dueAtMs: NOW - MIN });
    const state = unit1Done(FIVE_DAYS, { "u01-w9": relearning });
    expect(status(state)).toMatchObject({ ok: true, overdue: true });
    expect(plan(state, REVIEW).activity).toMatchObject({ kind: "card", id: "u01-w9" });
  });

  it("still holds a lesson back by load after 4 practised days", () => {
    const state = loaded(FOUR_DAYS);
    expect(status(state)).toMatchObject({ ok: false, reason: "load" });
    expect(plan(state, LESSON).activity).toBeNull();
  });

  it("gives no second lesson the day one was started, once the floor is met", () => {
    // u01-2 was started today, so nothing is overdue and the load check holds u02-1.
    const lessons = { "u01-1": "2026-09-19", "u01-2": "2026-09-30" };
    const state = loaded([...FIVE_DAYS, "2026-09-30"], lessons);
    expect(status(state)).toMatchObject({ ok: false, reason: "load" });
    expect(plan(state, LESSON).activity).toBeNull();
  });
});
