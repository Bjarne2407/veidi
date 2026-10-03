// Decision P4, option B (plan 48): the first lesson of a day in units 1 to 3
// starts whatever the time left; a session may run over by up to a lesson. A
// further lesson the same day, and any lesson from unit 4 on, must fit as before.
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

// The second content unit as unit 2 or unit 4; a 10-minute session with `leftMs` to go.
const plan = (unit: 2 | 4, s: ProgressState, leftMs: number) =>
  planNext(renumbered(unit - 2), s, newSession(NOW - (10 * MIN - leftMs), 10), NOW, OFFSET)
    .activity;

const LESSON = { kind: "lesson", lesson: { id: "u02-1" } };

describe("planNext: the first lesson of a day in units 1 to 3", () => {
  it("starts unit 2's lesson with a second left", () => {
    expect(plan(2, state("2026-09-20"), 1_000)).toMatchObject(LESSON);
  });

  it("does not start a second lesson that day without the time for it", () => {
    // u01-2 was started today, so u02-1 must fit; it does with the whole session.
    expect(plan(2, state("2026-09-30"), 1_000)).not.toMatchObject({ kind: "lesson" });
    expect(plan(2, state("2026-09-30"), 10 * MIN)).toMatchObject(LESSON);
  });

  it("does not start unit 4's lesson without the time for it", () => {
    expect(plan(4, state("2026-09-20"), 1_000)).not.toMatchObject({ kind: "lesson" });
    expect(plan(4, state("2026-09-20"), 10 * MIN)).toMatchObject(LESSON);
  });

  it("starts an overdue lesson in unit 2 with a second left too", () => {
    const days = Object.fromEntries(
      ["25", "26", "27", "28", "29"].map((d) => [`2026-09-${d}`, day({ practiceMs: 5 * MIN })]),
    );
    expect(plan(2, { ...state("2026-09-20"), days }, 1_000)).toMatchObject(LESSON);
    expect(plan(4, { ...state("2026-09-20"), days }, 1_000)).not.toMatchObject({ kind: "lesson" });
  });

  it("starts nothing once the session's time is used up", () => {
    expect(plan(2, state("2026-09-20"), 0)).toBeNull();
  });
});
