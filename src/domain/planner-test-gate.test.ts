// Decision P19 and P4 as amended 2026-10-03 (plan 57): a lesson session starts
// the next unit's first lesson only once the unit before's test is passed, in
// every unit (no early-units exception). Since plan 51 no session is timed, so
// it starts however long ago the session began. Replaces planner-early-units.test.ts.
import { describe, expect, it } from "vitest";

import type { ProgressState } from "@/contracts/progress";
import {
  card,
  day,
  NOW,
  OFFSET,
  progress,
  UNIT1_ITEMS,
} from "@/domain/__fixtures__/planner-content";
import { renumbered } from "@/domain/__fixtures__/renumbered-content";
import { newSession, planNext } from "@/domain/planner";

const MIN = 60_000;
const DIALOGUE_DONE = { "u01-dialogue": { day: "2026-09-25", score: 1, of: 1 } };
const PASSED = { lastDay: "2026-09-21", passed: true };

// The unit before settled, its dialogue played and its test passed (`unitBefore`)
// or not (null): only the lesson u02-1 (the second content unit) is left.
// `lastLesson` is the day u01-2 started.
const state = (lastLesson: string, unitBefore: number | null): ProgressState =>
  progress({
    lessons: { "u01-1": "2026-09-19", "u01-2": lastLesson },
    cards: Object.fromEntries(UNIT1_ITEMS.map((id) => [id, card()])),
    dialogues: DIALOGUE_DONE,
    tests: unitBefore === null ? {} : { [String(unitBefore)]: PASSED },
  });

// The second content unit as unit 2, 3 or 4; a lesson session that began `agoMs` ago.
const plan = (unit: 2 | 3 | 4, s: ProgressState, agoMs: number) =>
  planNext(renumbered(unit - 2), s, newSession(NOW - agoMs, { kind: "lesson" }), NOW, OFFSET)
    .activity;

const LESSON = { kind: "lesson", lesson: { id: "u02-1" } };

describe("planNext: the next unit's lesson in a lesson session", () => {
  it.each([2, 3, 4] as const)(
    "starts unit %i's lesson at once and an hour after the start, with the test before passed",
    (unit) => {
      expect(plan(unit, state("2026-09-20", unit - 1), 0)).toMatchObject(LESSON);
      expect(plan(unit, state("2026-09-20", unit - 1), 60 * MIN)).toMatchObject(LESSON);
    },
  );

  it.each([2, 3, 4] as const)(
    "starts no lesson in unit %i, the day's first or not, while the test before isn't passed",
    (unit) => {
      expect(plan(unit, state("2026-09-20", null), 0)).toBeNull();
      expect(plan(unit, state("2026-09-30", null), 0)).toBeNull();
    },
  );

  it("starts a second lesson the same day when the load check lets it", () => {
    // u01-2 was started today and unit 1's test passed; the load check passes.
    expect(plan(2, state("2026-09-30", 1), 60 * MIN)).toMatchObject(LESSON);
  });

  it("starts an overdue lesson in units 2 and 4 only with the test before passed", () => {
    const days = Object.fromEntries(
      ["25", "26", "27", "28", "29"].map((d) => [`2026-09-${d}`, day({ practiceMs: 5 * MIN })]),
    );
    expect(plan(2, { ...state("2026-09-20", 1), days }, 60 * MIN)).toMatchObject(LESSON);
    expect(plan(4, { ...state("2026-09-20", 3), days }, 60 * MIN)).toMatchObject(LESSON);
    expect(plan(2, { ...state("2026-09-20", null), days }, 60 * MIN)).toBeNull();
  });
});
