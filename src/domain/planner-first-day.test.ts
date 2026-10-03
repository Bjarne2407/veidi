// Plan 48 step 1: the first day of the goal as a planner fixture. A 10-minute
// session from no progress, every card right in 3 to 5 s, then "keep going"
// twice. This pins today's behaviour; steps 2 to 4 change it.
import { describe, expect, it } from "vitest";

import { FIRST_DAY_ITEMS } from "@/domain/__fixtures__/first-day-content";
import { createLearner, firstDay, type Move } from "@/domain/__fixtures__/first-day-learner";

const cards = (moves: readonly Move[]): Move[] => moves.filter((m) => m.kind === "card");
const drills = (moves: readonly Move[]): Move[] => moves.filter((m) => m.kind === "sound");

describe("the first day, baseline that plan 48 steps 2 to 4 change", () => {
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

  it("drills more than one sound in a session, and the last round is only drills", () => {
    expect(runs.map((r) => drills(r.moves).length)).toEqual([4, 4, 4]);
    expect(runs[2]?.moves.every((m) => m.kind === "sound")).toBe(true);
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
