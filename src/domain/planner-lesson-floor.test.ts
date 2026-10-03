// Decision P4, the lesson floor: a lesson that is overdue (5 practised days
// without a new one, see lessonStatus) opens the session: it is planned before
// due learning cards and due reviews. Today is 2026-09-30 (NOW).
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

const MIN = 60_000;
const LESSON_U02 = PLANNER_CONTENT.units[1]!.lessons[0]!;
const START_U02 = { kind: "lesson", lesson: LESSON_U02 };
// 60 s + 3 items × (15 s + 2 × 10 s default per review).
const U02_ESTIMATE_MS = 165_000;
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

// A session of `minutes` that started `elapsedMs` ago.
const running = (elapsedMs: number, minutes: 5 | 10 | 15 | null = 10): Session =>
  newSession(NOW - elapsedMs, minutes);

// As units 4 and 5, where the gate and the load check still hold the day's first lesson.
const plan = (state: ProgressState, session: Session = running(0)) =>
  planNext(LATE_CONTENT, state, session, NOW, OFFSET);

const DUE_REVIEW = { kind: "card", id: "u01-w0", isExtra: false };

describe("planNext: a new lesson at least every 5 practised days", () => {
  it("starts an overdue lesson before the due reviews", () => {
    expect(plan(unit1Done(10, FIVE_DAYS)).activity).toEqual(START_U02);
  });

  it("starts an overdue lesson the unit gate would hold back", () => {
    expect(plan(unit1Done(6, FIVE_DAYS)).activity).toEqual(START_U02);
  });

  it("starts an overdue lesson first in a 5-minute and in an open session too", () => {
    expect(plan(unit1Done(6, FIVE_DAYS), running(0, 5)).activity).toEqual(START_U02);
    expect(plan(unit1Done(6, FIVE_DAYS), running(0, null)).activity).toEqual(START_U02);
  });

  it("still gives due reviews the first half when the lesson is not overdue", () => {
    const state = unit1Done(10, FOUR_DAYS);
    expect(plan(state, running(0)).activity).toMatchObject(DUE_REVIEW);
    expect(plan(state, running(5 * MIN - 1)).activity).toMatchObject(DUE_REVIEW);
    expect(plan(state, running(5 * MIN)).activity).toEqual(START_U02);
  });

  it("still holds a gated lesson back after 4 practised days", () => {
    const state = unit1Done(6, FOUR_DAYS);
    expect(plan(state, running(0)).activity).toMatchObject(DUE_REVIEW);
    expect(plan(state, running(5 * MIN)).activity).toMatchObject(DUE_REVIEW);
  });

  it("starts an overdue lesson before a due learning card, so it opens the session", () => {
    const relearning = card({ state: "relearning", step: 0, dueAtMs: NOW - MIN });
    const state = unit1Done(6, FIVE_DAYS, { "u01-w9": relearning });
    expect(plan(state).activity).toEqual(START_U02);
  });

  it("still puts a due learning card before a lesson that is not overdue", () => {
    const relearning = card({ state: "relearning", step: 0, dueAtMs: NOW - MIN });
    const state = unit1Done(10, FOUR_DAYS, { "u01-w9": relearning });
    expect(plan(state, running(0)).activity).toMatchObject({ kind: "card", id: "u01-w9" });
    expect(plan(state, running(5 * MIN)).activity).toMatchObject({ kind: "card", id: "u01-w9" });
  });

  it("puts a due learning card first when the overdue lesson no longer fits", () => {
    const relearning = card({ state: "relearning", step: 0, dueAtMs: NOW - MIN });
    const state = unit1Done(6, FIVE_DAYS, { "u01-w9": relearning });
    const session = running(10 * MIN - 0.6 * U02_ESTIMATE_MS + 1);
    expect(plan(state, session).activity).toMatchObject({ kind: "card", id: "u01-w9" });
  });

  it("starts an overdue lesson only with 60% of its estimate left", () => {
    const state = unit1Done(6, FIVE_DAYS);
    const left = (ms: number) => running(10 * MIN - ms);
    expect(plan(state, left(0.6 * U02_ESTIMATE_MS)).activity).toEqual(START_U02);
    expect(plan(state, left(0.6 * U02_ESTIMATE_MS - 1)).activity).toMatchObject(DUE_REVIEW);
  });

  it("gives a timed session that had its lesson today no second one before the reviews", () => {
    // u01-2 was started in this session, so nothing is overdue today.
    const lessons = { "u01-1": "2026-09-19", "u01-2": "2026-09-30" };
    const state = unit1Done(10, [...FIVE_DAYS, "2026-09-30"], {}, lessons);
    const session: Session = {
      ...running(6 * MIN),
      lessons: ["u01-2"],
      soundDone: new Set(["s:length"]),
    };
    expect(plan(state, session).activity).toMatchObject(DUE_REVIEW);
    // A fresh round on the same day is back to reviews first.
    expect(plan(state, running(0)).activity).toMatchObject(DUE_REVIEW);
  });
});
