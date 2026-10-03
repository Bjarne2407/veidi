// Decision P4, option B (plan 48): the first lesson of a day in units 1 to 3
// starts whatever the gate and the load check say. Since plan 51 no session is
// timed, so a lesson session starts it however long ago the session began.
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

// The unit before settled and solid, its dialogue played: only the lesson
// u02-1 (the second content unit) is left. `lastLesson` is the day u01-2 started.
const state = (lastLesson: string): ProgressState =>
  progress({
    lessons: { "u01-1": "2026-09-19", "u01-2": lastLesson },
    cards: Object.fromEntries(UNIT1_ITEMS.map((id) => [id, card()])),
    dialogues: DIALOGUE_DONE,
  });

// The second content unit as unit 2 or unit 4; a lesson session that began `agoMs` ago.
const plan = (unit: 2 | 4, s: ProgressState, agoMs: number) =>
  planNext(renumbered(unit - 2), s, newSession(NOW - agoMs, { kind: "lesson" }), NOW, OFFSET)
    .activity;

const LESSON = { kind: "lesson", lesson: { id: "u02-1" } };

describe("planNext: the next lesson of a lesson session, whatever the clock", () => {
  it.each([2, 4] as const)(
    "starts unit %i's lesson at once and an hour after the start",
    (unit) => {
      expect(plan(unit, state("2026-09-20"), 0)).toMatchObject(LESSON);
      expect(plan(unit, state("2026-09-20"), 60 * MIN)).toMatchObject(LESSON);
    },
  );

  it("starts a second lesson the same day when the load check lets it", () => {
    // u01-2 was started today, so u02-1 follows the gate and the load check; both pass.
    expect(plan(2, state("2026-09-30"), 60 * MIN)).toMatchObject(LESSON);
  });

  it("starts an overdue lesson in units 2 and 4", () => {
    const days = Object.fromEntries(
      ["25", "26", "27", "28", "29"].map((d) => [`2026-09-${d}`, day({ practiceMs: 5 * MIN })]),
    );
    expect(plan(2, { ...state("2026-09-20"), days }, 60 * MIN)).toMatchObject(LESSON);
    expect(plan(4, { ...state("2026-09-20"), days }, 60 * MIN)).toMatchObject(LESSON);
  });
});
