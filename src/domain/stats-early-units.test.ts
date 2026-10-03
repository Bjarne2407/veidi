// Decision P4 as amended 2026-10-02 (plan 48): in units 1 to 3 the first new
// lesson of a day starts whatever the unit gate and the load check say; a
// further one the same day follows them. The overdue rule stays first.
// Today is 2026-09-30 (NOW).
import { describe, expect, it } from "vitest";

import type { CardState } from "@/contracts/progress";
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
import { renumbered } from "@/domain/__fixtures__/renumbered-content";
import { lessonStatus } from "@/domain/stats";

const TODAY = "2026-09-30";
// The second content unit, as unit 2 (PLANNER_CONTENT), 3 or 4 (renumbered).
const NEXT = PLANNER_CONTENT.units[1]!.lessons[0]!;
// The unit before it was finished on earlier days; or its last lesson today.
const EARLIER = { "u01-1": "2026-09-19", "u01-2": "2026-09-20" };
const TODAY_TOO = { "u01-1": "2026-09-19", "u01-2": TODAY };

// The unit before with `ready` of its 10 items settled: 7 open the gate.
const unitBefore = (ready: number): Record<string, CardState> =>
  Object.fromEntries(
    UNIT1_ITEMS.map((id, n) => [id, n < ready ? card() : card({ stabilityDays: 2 })]),
  );

const status = (unit: 2 | 3 | 4, cards: Record<string, CardState>, lessons = EARLIER) =>
  lessonStatus(renumbered(unit - 2), progress({ cards, lessons }), NOW, OFFSET);

// The day's first lesson in units 1 to 3, flagged so the planner skips its time check too.
const EARLY = { ok: true, lesson: NEXT, early: true };
const gated = (unit: number) => ({
  ok: false,
  reason: "gate",
  lesson: NEXT,
  unit,
  ready: 6,
  need: 7,
});

describe("lessonStatus: the first lesson of a day in units 1 to 3", () => {
  it("starts unit 2's lesson with unit 1 not solid, and gates a second one the same day", () => {
    expect(status(2, unitBefore(6))).toEqual(EARLY);
    expect(status(2, unitBefore(6), TODAY_TOO)).toEqual(gated(1));
  });

  it("starts unit 3's lesson with unit 2 not solid, and gates a second one the same day", () => {
    expect(status(3, unitBefore(6))).toEqual(EARLY);
    expect(status(3, unitBefore(6), TODAY_TOO)).toEqual(gated(2));
  });

  it("skips the load check for the first lesson of the day, not for a second", () => {
    // 60 s per review leaves room for 4 a day; two cards due in 3 days and
    // the lesson's 3 items project 5.
    const cards = {
      ...unitBefore(10),
      "u01-w1": card({ dueAtMs: NOW + 3 * DAY_MS }),
      "u01-w2": card({ dueAtMs: NOW + 3 * DAY_MS }),
    };
    const slow = (lessons: Record<string, string>) =>
      lessonStatus(
        PLANNER_CONTENT,
        progress({ cards, lessons, recentAnswerMs: [60_000] }),
        NOW,
        OFFSET,
      );
    expect(slow(EARLIER)).toEqual(EARLY);
    expect(slow(TODAY_TOO)).toEqual({
      ok: false,
      reason: "load",
      lesson: NEXT,
      projected: 5,
      cap: 4,
    });
  });

  it("gates unit 4 as before, first lesson of the day or not", () => {
    expect(status(4, unitBefore(6))).toEqual(gated(3));
  });

  it("still answers overdue first, early too as the day's first lesson", () => {
    const practised = { practiceMs: 5 * 60_000, reviews: 20 };
    const days = Object.fromEntries(
      ["2026-09-25", "2026-09-26", "2026-09-27", "2026-09-28", "2026-09-29"].map((k) => [
        k,
        day(practised),
      ]),
    );
    const state = progress({ cards: unitBefore(6), lessons: EARLIER, days });
    expect(lessonStatus(PLANNER_CONTENT, state, NOW, OFFSET)).toEqual({
      ok: true,
      lesson: NEXT,
      overdue: true,
      early: true,
    });
  });
});
