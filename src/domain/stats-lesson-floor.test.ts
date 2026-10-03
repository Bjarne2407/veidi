// Decision P4, the lesson floor: after 5 practised days without a new lesson
// the next one is overdue and may start whatever the unit gate and the load
// check say. Today is 2026-09-30 (NOW).
import { describe, expect, it } from "vitest";

import type { CardState, DayState } from "@/contracts/progress";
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
import { LATE_CONTENT } from "@/domain/__fixtures__/renumbered-content";
import { lessonStatus } from "@/domain/stats";

const MIN = 60_000;
const LESSON_U01_1 = PLANNER_CONTENT.units[0]!.lessons[0]!;
const LESSON_U02 = PLANNER_CONTENT.units[1]!.lessons[0]!;
// Unit 1's last lesson was started on 20 September, ten days ago.
const UNIT1_DONE = { "u01-1": "2026-09-19", "u01-2": "2026-09-20" };

// Unit 1 with 6 of 10 items ready: one short of the gate.
const underGate = (): Record<string, CardState> =>
  Object.fromEntries(UNIT1_ITEMS.map((id, n) => [id, n < 6 ? card() : card({ stabilityDays: 2 })]));

// Five minutes of practice on each of the days.
const practisedOn = (...keys: string[]): Record<string, DayState> =>
  Object.fromEntries(keys.map((key) => [key, day({ practiceMs: 5 * MIN, reviews: 20 })]));

const FOUR_DAYS = ["2026-09-26", "2026-09-27", "2026-09-28", "2026-09-29"];
const FIVE_DAYS = ["2026-09-25", ...FOUR_DAYS];

// Units 4 and 5 (LATE_CONTENT): past the early units, the gate holds as it always did.
const GATED = { ok: false, reason: "gate", lesson: LESSON_U02, unit: 4, ready: 6, need: 7 };
const OVERDUE = { ok: true, lesson: LESSON_U02, overdue: true };

const gatedAfter = (days: Record<string, DayState>, lessons: Record<string, string> = UNIT1_DONE) =>
  lessonStatus(LATE_CONTENT, progress({ cards: underGate(), lessons, days }), NOW, OFFSET);

describe("lessonStatus: a new lesson at least every 5 practised days", () => {
  it("offers a gated lesson as overdue after 5 practised days without a new lesson", () => {
    expect(gatedAfter(practisedOn(...FIVE_DAYS))).toEqual(OVERDUE);
  });

  it("keeps the lesson gated after 4 practised days", () => {
    expect(gatedAfter(practisedOn(...FOUR_DAYS))).toEqual(GATED);
  });

  it("does not count days without practice: 10 calendar days, 4 of them practised", () => {
    const days = {
      ...practisedOn("2026-09-22", "2026-09-24", "2026-09-26", "2026-09-28"),
      // Opened the app, no practice time logged.
      "2026-09-29": day(),
    };
    expect(gatedAfter(days)).toEqual(GATED);
  });

  it("does not count a session earlier today, so the status holds for the whole day", () => {
    expect(gatedAfter(practisedOn(...FOUR_DAYS, "2026-09-30"))).toEqual(GATED);
  });

  it("does not count practice on the day the last lesson was started", () => {
    expect(gatedAfter(practisedOn("2026-09-20", ...FOUR_DAYS))).toEqual(GATED);
  });

  it("counts from the latest lesson day when several lessons were started", () => {
    // u01-1 was started after u01-2 here: the order of the record doesn't matter.
    const lessons = { "u01-1": "2026-09-25", "u01-2": "2026-09-20" };
    expect(gatedAfter(practisedOn("2026-09-24", ...FIVE_DAYS), lessons)).toEqual(GATED);
  });

  it("is not overdue on the day a lesson was started", () => {
    const lessons = { "u01-1": "2026-09-19", "u01-2": "2026-09-30" };
    expect(gatedAfter(practisedOn(...FIVE_DAYS, "2026-09-30"), lessons)).toEqual(GATED);
  });

  describe("load check", () => {
    // 60 s per review and 5 minutes a day leave room for 4 reviews a day; two
    // cards due in three days plus the lesson's 3 items project 5.
    const loaded = (days: Record<string, DayState>) => {
      const cards = Object.fromEntries(UNIT1_ITEMS.map((id) => [id, card()]));
      cards["u01-w1"] = card({ dueAtMs: NOW + 3 * DAY_MS });
      cards["u01-w2"] = card({ dueAtMs: NOW + 3 * DAY_MS });
      const state = progress({ recentAnswerMs: [60_000], lessons: UNIT1_DONE, cards, days });
      return lessonStatus(LATE_CONTENT, state, NOW, OFFSET);
    };

    it("offers a lesson held back by load as overdue after 5 practised days", () => {
      expect(loaded(practisedOn(...FIVE_DAYS))).toEqual(OVERDUE);
    });

    it("keeps holding it back after 4 practised days", () => {
      expect(loaded(practisedOn(...FOUR_DAYS))).toEqual({
        ok: false,
        reason: "load",
        lesson: LESSON_U02,
        projected: 5,
        cap: 4,
      });
    });
  });

  it("marks a lesson that could start anyway as overdue too", () => {
    const cards = Object.fromEntries(UNIT1_ITEMS.map((id) => [id, card()]));
    const state = progress({ cards, lessons: UNIT1_DONE, days: practisedOn(...FIVE_DAYS) });
    expect(lessonStatus(LATE_CONTENT, state, NOW, OFFSET)).toEqual(OVERDUE);
  });

  it("is never overdue before the first lesson was started", () => {
    const state = progress({ days: practisedOn(...FIVE_DAYS) });
    expect(lessonStatus(LATE_CONTENT, state, NOW, OFFSET)).toEqual({
      ok: true,
      lesson: LESSON_U01_1,
    });
  });

  it("has nothing overdue once the course is finished", () => {
    const lessons = { ...UNIT1_DONE, "u02-1": "2026-09-21" };
    const state = progress({ lessons, days: practisedOn(...FIVE_DAYS) });
    expect(lessonStatus(LATE_CONTENT, state, NOW, OFFSET)).toEqual({
      ok: false,
      reason: "finished",
    });
  });
});
