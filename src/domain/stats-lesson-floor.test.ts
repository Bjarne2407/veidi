// Decision P4, the lesson floor: after 5 practised days without a new lesson
// the next one is overdue and may start whatever the load check says, but
// never past a unit test that isn't passed (P4 as amended 2026-10-03). Today
// is 2026-09-30 (NOW).
import { describe, expect, it } from "vitest";

import type { DayState, ProgressState } from "@/contracts/progress";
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
import { lessonStatus } from "@/domain/stats";

const MIN = 60_000;
const LESSON_U01_1 = PLANNER_CONTENT.units[0]!.lessons[0]!;
const LESSON_U02 = PLANNER_CONTENT.units[1]!.lessons[0]!;
// Unit 1's last lesson was started on 20 September, ten days ago.
const UNIT1_DONE = { "u01-1": "2026-09-19", "u01-2": "2026-09-20" };
const UNIT1_PASSED = { "1": { lastDay: "2026-09-21", passed: true } };

// Five minutes of practice on each of the days.
const practisedOn = (...keys: string[]): Record<string, DayState> =>
  Object.fromEntries(keys.map((key) => [key, day({ practiceMs: 5 * MIN, reviews: 20 })]));

const FOUR_DAYS = ["2026-09-26", "2026-09-27", "2026-09-28", "2026-09-29"];
const FIVE_DAYS = ["2026-09-25", ...FOUR_DAYS];

const LOADED = { ok: false, reason: "load", lesson: LESSON_U02, projected: 5, cap: 4 };
const OVERDUE = { ok: true, lesson: LESSON_U02, overdue: true };

// Unit 1 passed, and u02-1 held back by load: 60 s per review and 5 minutes a
// day leave room for 4 reviews a day; two cards due in three days plus the
// lesson's 3 items project 5.
const loadedAfter = (
  days: Record<string, DayState>,
  lessons: Record<string, string> = UNIT1_DONE,
  tests: ProgressState["tests"] = UNIT1_PASSED,
) => {
  const cards = Object.fromEntries(UNIT1_ITEMS.map((id) => [id, card()]));
  cards["u01-w1"] = card({ dueAtMs: NOW + 3 * DAY_MS });
  cards["u01-w2"] = card({ dueAtMs: NOW + 3 * DAY_MS });
  const state = progress({ recentAnswerMs: [60_000], lessons, cards, days, tests });
  return lessonStatus(PLANNER_CONTENT, state, NOW, OFFSET);
};

describe("lessonStatus: a new lesson at least every 5 practised days", () => {
  it("offers a lesson held back by load as overdue after 5 practised days", () => {
    expect(loadedAfter(practisedOn(...FIVE_DAYS))).toEqual(OVERDUE);
  });

  it("keeps holding it back after 4 practised days", () => {
    expect(loadedAfter(practisedOn(...FOUR_DAYS))).toEqual(LOADED);
  });

  it("never passes a unit test that isn't passed, taken or not", () => {
    const failed = { "1": { lastDay: "2026-09-29", passed: false } };
    const held = { ok: false, reason: "test", unit: 1 };
    expect(loadedAfter(practisedOn(...FIVE_DAYS), UNIT1_DONE, {})).toEqual(held);
    expect(loadedAfter(practisedOn(...FIVE_DAYS), UNIT1_DONE, failed)).toEqual(held);
  });

  it("does not count days without practice: 10 calendar days, 4 of them practised", () => {
    const days = {
      ...practisedOn("2026-09-22", "2026-09-24", "2026-09-26", "2026-09-28"),
      // Opened the app, no practice time logged.
      "2026-09-29": day(),
    };
    expect(loadedAfter(days)).toEqual(LOADED);
  });

  it("does not count a session earlier today, so the status holds for the whole day", () => {
    expect(loadedAfter(practisedOn(...FOUR_DAYS, "2026-09-30"))).toEqual(LOADED);
  });

  it("does not count practice on the day the last lesson was started", () => {
    expect(loadedAfter(practisedOn("2026-09-20", ...FOUR_DAYS))).toEqual(LOADED);
  });

  it("counts from the latest lesson day when several lessons were started", () => {
    // u01-1 was started after u01-2 here: the order of the record doesn't matter.
    const lessons = { "u01-1": "2026-09-25", "u01-2": "2026-09-20" };
    expect(loadedAfter(practisedOn("2026-09-24", ...FIVE_DAYS), lessons)).toEqual(LOADED);
  });

  it("is not overdue on the day a lesson was started", () => {
    const lessons = { "u01-1": "2026-09-19", "u01-2": "2026-09-30" };
    expect(loadedAfter(practisedOn(...FIVE_DAYS, "2026-09-30"), lessons)).toEqual(LOADED);
  });

  it("marks a lesson that could start anyway as overdue too", () => {
    const cards = Object.fromEntries(UNIT1_ITEMS.map((id) => [id, card()]));
    const days = practisedOn(...FIVE_DAYS);
    const state = progress({ cards, lessons: UNIT1_DONE, days, tests: UNIT1_PASSED });
    expect(lessonStatus(PLANNER_CONTENT, state, NOW, OFFSET)).toEqual(OVERDUE);
  });

  it("is never overdue before the first lesson was started", () => {
    const state = progress({ days: practisedOn(...FIVE_DAYS) });
    expect(lessonStatus(PLANNER_CONTENT, state, NOW, OFFSET)).toEqual({
      ok: true,
      lesson: LESSON_U01_1,
    });
  });

  it("has nothing overdue once the course is finished", () => {
    const lessons = { ...UNIT1_DONE, "u02-1": "2026-09-21" };
    const state = progress({ lessons, days: practisedOn(...FIVE_DAYS) });
    expect(lessonStatus(PLANNER_CONTENT, state, NOW, OFFSET)).toEqual({
      ok: false,
      reason: "finished",
    });
  });
});
