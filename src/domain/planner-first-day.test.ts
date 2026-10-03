// Plan 48: the first day of the goal as a planner fixture. A 10-minute
// session from no progress, every card right in 3 to 5 s, then "keep going"
// twice. Second showings are typed and mixed, learn-ahead never repeats the
// card just shown, a session drills one sound at most and ends when nothing
// is left.
import { describe, expect, it } from "vitest";

import { FIRST_DAY_ITEMS } from "@/domain/__fixtures__/first-day-content";
import {
  createLearner,
  FIRST_DAY_START,
  firstDay,
  type Move,
} from "@/domain/__fixtures__/first-day-learner";

const cards = (moves: readonly Move[]): Move[] => moves.filter((m) => m.kind === "card");
const drills = (moves: readonly Move[]): Move[] => moves.filter((m) => m.kind === "sound");

const MIN = 60_000;

describe("the first day: typed second showings in a mixed order, no card twice through learn-ahead, one drill per session, ends when nothing is left", () => {
  const learner = createLearner();
  const runs = firstDay(learner);
  const [first] = runs;
  const lesson1 = FIRST_DAY_ITEMS["u01-1"];
  const lesson1Cards = cards(first?.moves ?? []).filter((m) => lesson1.includes(m.ref));
  const firstShowing = lesson1Cards.slice(0, lesson1.length);
  const secondShowing = lesson1Cards.slice(lesson1.length);

  it("opens with lesson 1 and its sound note's drill", () => {
    expect(first?.moves.slice(0, 2).map((m) => `${m.kind}:${m.ref}`)).toEqual([
      "lesson:u01-1",
      "sound:s:o-tilde",
    ]);
  });

  it("shows lesson 1 first as tiles in lesson order", () => {
    expect(firstShowing.map((m) => m.ref)).toEqual(lesson1);
    expect(firstShowing.every((m) => m.mode === "tiles")).toBe(true);
  });

  it("shows lesson 1 a second time as its 11 cards in a mixed order, typed, before they are due", () => {
    const order = secondShowing.map((m) => m.ref);
    expect(order).not.toEqual(lesson1);
    expect(order.toSorted()).toEqual(lesson1);
    expect(secondShowing.every((m) => m.mode === "cloze" || m.mode === "produce")).toBe(true);
    expect(secondShowing.every((m) => m.wasDue === false)).toBe(true);
  });

  it("never shows a card twice in a row through learn-ahead", () => {
    for (const { moves } of runs) {
      const repeats = moves.filter(
        (m, n) => m.kind === "card" && m.wasDue === false && moves[n - 1]?.ref === m.ref,
      );
      expect(repeats).toEqual([]);
    }
  });

  it("drills one sound at most per session, so lesson 2's note gets no drill", () => {
    expect(runs.map((r) => drills(r.moves).length)).toEqual([1, 0, 0]);
    const lesson2 = first?.moves.findIndex((m) => m.ref === "u01-2") ?? -1;
    expect(first?.moves[lesson2 + 1]).toMatchObject({ kind: "card", ref: "u01-2-01" });
  });

  it("ends each session when nothing is left, before its 10 minutes", () => {
    expect(runs.map((r) => (r.endMs - r.startMs) / 1000)).toEqual([295, 212, 0]);
    expect(runs.every((r) => r.endMs - r.startMs < 10 * MIN)).toBe(true);
    // The third round has nothing to offer: no filler drill, it ends at once.
    expect(runs[2]).toMatchObject({ startMs: FIRST_DAY_START + 527_000, moves: [] });
  });

  it("introduces all of unit 1 on the first day", () => {
    const lessons = runs.flatMap((r) => r.moves.filter((m) => m.kind === "lesson"));
    expect(lessons.map((m) => m.ref)).toEqual(["u01-1", "u01-2", "u01-3"]);
    expect(Object.keys(learner.progress().cards)).toHaveLength(36);
  });

  it("is the same day on every run", () => {
    expect(firstDay()).toEqual(runs);
  });
});
