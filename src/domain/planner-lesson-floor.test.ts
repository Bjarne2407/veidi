// Decision P4, the lesson floor: a lesson that is overdue (5 practised days
// without a new one, see lessonStatus) is offered as home's new lesson and
// starts a lesson session whatever the unit gate says. A review never starts it
// (P4 as amended 2026-10-02). Today is 2026-09-30 (NOW).
import { describe, expect, it } from "vitest";

import type { CardState, DayState, ProgressState } from "@/contracts/progress";
import {
  card,
  day,
  NOW,
  OFFSET,
  PLANNER_CONTENT,
  progress,
  UNIT1_ITEMS,
} from "@/domain/__fixtures__/planner-content";
import { LATE_CONTENT } from "@/domain/__fixtures__/renumbered-content";
import { newSession, planNext, type Session } from "@/domain/planner";
import { lessonStatus } from "@/domain/stats";

const MIN = 60_000;
const LESSON_U02 = PLANNER_CONTENT.units[1]!.lessons[0]!;
const START_U02 = { kind: "lesson", lesson: LESSON_U02 };
const UNIT1_DONE = { "u01-1": "2026-09-19", "u01-2": "2026-09-20" };

const practisedOn = (...keys: string[]): Record<string, DayState> =>
  Object.fromEntries(keys.map((key) => [key, day({ practiceMs: 10 * MIN, reviews: 30 })]));

const FOUR_DAYS = ["2026-09-26", "2026-09-27", "2026-09-28", "2026-09-29"];
const FIVE_DAYS = ["2026-09-25", ...FOUR_DAYS];

// Unit 1 introduced with `ready` of its 10 items settled (7 open the gate), one
// review due now, and practice on `days` since its last lesson.
function unit1Done(
  ready: number,
  days: readonly string[],
  cards: Record<string, CardState> = {},
  lessons: Record<string, string> = UNIT1_DONE,
): ProgressState {
  const unit1 = Object.fromEntries(
    UNIT1_ITEMS.map((id, n) => [id, n < ready ? card() : card({ stabilityDays: 2 })]),
  );
  return progress({
    lessons,
    days: practisedOn(...days),
    cards: { ...unit1, "u01-w0": card({ dueAtMs: NOW }), ...cards },
  });
}

const LESSON: Session = newSession(NOW, { kind: "lesson" });
const REVIEW: Session = newSession(NOW, { kind: "review" });

// As units 4 and 5, where the gate and the load check still hold the day's first lesson.
const plan = (state: ProgressState, session: Session) =>
  planNext(LATE_CONTENT, state, session, NOW, OFFSET);
const status = (state: ProgressState) => lessonStatus(LATE_CONTENT, state, NOW, OFFSET);

const DUE_REVIEW = { kind: "card", id: "u01-w0", isExtra: false };

describe("planNext: a new lesson at least every 5 practised days", () => {
  it("starts an overdue lesson in a lesson session", () => {
    expect(plan(unit1Done(10, FIVE_DAYS), LESSON).activity).toEqual(START_U02);
  });

  it("starts an overdue lesson the unit gate would hold back", () => {
    expect(plan(unit1Done(6, FIVE_DAYS), LESSON).activity).toEqual(START_U02);
  });

  it("starts an overdue lesson an hour after the lesson session's start", () => {
    const late = newSession(NOW - 60 * MIN, { kind: "lesson" });
    expect(plan(unit1Done(6, FIVE_DAYS), late).activity).toEqual(START_U02);
  });

  it("returns no lesson in a review while lessonStatus says it is overdue", () => {
    const state = unit1Done(6, FIVE_DAYS);
    expect(status(state)).toMatchObject({ ok: true, overdue: true, lesson: { id: "u02-1" } });
    expect(plan(state, REVIEW).activity).toMatchObject(DUE_REVIEW);
  });

  it("returns a due learning card in a review before due reviews, with a lesson overdue", () => {
    const relearning = card({ state: "relearning", step: 0, dueAtMs: NOW - MIN });
    const state = unit1Done(6, FIVE_DAYS, { "u01-w9": relearning });
    expect(status(state)).toMatchObject({ ok: true, overdue: true });
    expect(plan(state, REVIEW).activity).toMatchObject({ kind: "card", id: "u01-w9" });
  });

  it("still holds a gated lesson back after 4 practised days", () => {
    const state = unit1Done(6, FOUR_DAYS);
    expect(status(state)).toMatchObject({ ok: false, reason: "gate" });
    expect(plan(state, LESSON).activity).toBeNull();
  });

  it("gives no second lesson the day one was started, once the floor is met", () => {
    // u01-2 was started today, so nothing is overdue and the gate holds u02-1.
    const lessons = { "u01-1": "2026-09-19", "u01-2": "2026-09-30" };
    const state = unit1Done(6, [...FIVE_DAYS, "2026-09-30"], {}, lessons);
    expect(status(state)).toMatchObject({ ok: false });
    expect(plan(state, LESSON).activity).toBeNull();
  });
});
