import { describe, expect, it } from "vitest";

import type { Content } from "@/contracts/content";
import type { CardState, ProgressState } from "@/contracts/progress";
import { FIRST_DAY_CONTENT } from "@/domain/__fixtures__/first-day-content";
import { FIRST_DAY_START } from "@/domain/__fixtures__/first-day-learner";
import { type KindRun, runKind } from "@/domain/__fixtures__/kind-session";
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
import { dayKey } from "@/domain/days";
import { LEARN_AHEAD_MS, newSession, planNext } from "@/domain/planner";
import { emptyState } from "@/domain/reducer";
import { PETAL_MS } from "@/domain/stats";

import { type HomeStarts, homeStarts, petalsThisWeek } from "./home-stats";

const MIN = 60_000;
const FIRST_DAY_OFFSET = 180;
const DIALOGUE_DONE = { "u01-dialogue": { day: "2026-09-25", score: 1, of: 1 } };
const UNIT1_DONE = { "u01-1": "2026-09-20", "u01-2": "2026-09-21" };
const ALL_DONE = { ...UNIT1_DONE, "u02-1": "2026-09-22" };
const UNIT2_PASSED = { "2": { lastDay: "2026-09-23", passed: true } };
const NEXT_LESSON = "Lesson u02-1";

// Reviewed `days` ago with S = 10, due in a week: a leftover once recall drops (9 days), not
// within a day of its review (0 or 1).
const aged = (days: number): CardState =>
  card({ lastReviewAtMs: NOW - days * DAY_MS, dueAtMs: NOW + 7 * DAY_MS });

// Unit 1 introduced, its dialogue played and its test passed (P19); `due` of its cards due
// now, the rest `aged(rest)`.
function unit1(
  due: readonly string[],
  {
    rest = 9,
    lessons = UNIT1_DONE,
    moreTests = {},
  }: { rest?: number; lessons?: Record<string, string>; moreTests?: ProgressState["tests"] } = {},
): ProgressState {
  const cards = Object.fromEntries(
    UNIT1_ITEMS.map((id) => [id, due.includes(id) ? card({ dueAtMs: NOW }) : aged(rest)]),
  );
  const tests = { "1": { lastDay: "2026-09-22", passed: true }, ...moreTests };
  return progress({ lessons, dialogues: DIALOGUE_DONE, cards, tests });
}

const starts = (state: ProgressState, nowMs = NOW): HomeStarts =>
  homeStarts(PLANNER_CONTENT, state, nowMs, OFFSET);

const freshReview = (content: Content, state: ProgressState, nowMs: number, offsetMin: number) =>
  planNext(content, state, newSession(nowMs, { kind: "review" }), nowMs, offsetMin);

// A lesson session of the first-day content, left after three answers.
const leftEarly = (): KindRun =>
  runKind({
    content: FIRST_DAY_CONTENT,
    progress: emptyState(),
    startMs: FIRST_DAY_START,
    offsetMin: FIRST_DAY_OFFSET,
    kind: { kind: "lesson" },
    leaveAfter: 3,
  });

describe("homeStarts: the four states", () => {
  it("offers both with a lesson and cards due", () => {
    expect(starts(unit1(["u01-w0", "u01-w5"]))).toEqual({
      lessonTitle: NEXT_LESSON,
      dueCount: 2,
      hasLeftovers: true,
      test: null,
    });
  });

  it("offers only the review when every lesson is done", () => {
    expect(
      starts(unit1(["u01-w0", "u01-w5"], { lessons: ALL_DONE, moreTests: UNIT2_PASSED })),
    ).toEqual({
      lessonTitle: null,
      dueCount: 2,
      hasLeftovers: true,
      test: null,
    });
  });

  it("offers only the lesson with nothing due, though leftovers exist", () => {
    // Home shows no "Practice anyway" beside a lesson: that is the Home component's rule.
    expect(starts(unit1([]))).toEqual({
      lessonTitle: NEXT_LESSON,
      dueCount: 0,
      hasLeftovers: true,
      test: null,
    });
  });

  it("offers neither but leftovers with no lesson and nothing due", () => {
    expect(starts(unit1([], { lessons: ALL_DONE, moreTests: UNIT2_PASSED }))).toEqual({
      lessonTitle: null,
      dueCount: 0,
      hasLeftovers: true,
      test: null,
    });
  });

  it("offers nothing at all with no lesson, nothing due and no leftovers", () => {
    expect(starts(unit1([], { rest: 0, lessons: ALL_DONE, moreTests: UNIT2_PASSED }))).toEqual({
      lessonTitle: null,
      dueCount: 0,
      hasLeftovers: false,
      test: null,
    });
  });
});

describe("homeStarts: the unit test (P19)", () => {
  const due = ["u01-w0", "u01-w5"];
  const gate = (moreTests: ProgressState["tests"] = {}) =>
    starts(unit1(due, { lessons: ALL_DONE, moreTests })).test;

  it("has no test while the unit still has a lesson to learn", () => {
    expect(starts(unit1(due)).test).toBeNull();
  });

  it("offers the test of a learned unit that has none yet", () => {
    expect(gate()).toEqual({ unit: 2, tried: false, hasNext: false });
  });

  it("marks the test tried after a failed try today", () => {
    // OFFSET 0 reads NOW's day; a try on that day is today's.
    const today = dayKey(NOW, OFFSET);
    expect(gate({ "2": { lastDay: today, passed: false } })).toEqual({
      unit: 2,
      tried: true,
      hasNext: false,
    });
  });

  it("offers a test not tried after a failed try on an earlier day", () => {
    expect(gate({ "2": { lastDay: "2026-09-20", passed: false } })).toEqual({
      unit: 2,
      tried: false,
      hasNext: false,
    });
  });

  it("knows a unit follows the gate unit", () => {
    const state = progress({ lessons: UNIT1_DONE, dialogues: DIALOGUE_DONE });
    expect(starts(state).test).toEqual({ unit: 1, tried: false, hasNext: true });
  });

  it("has no test once every unit is passed", () => {
    expect(gate(UNIT2_PASSED)).toBeNull();
  });
});

describe("homeStarts: the review count", () => {
  // Three reviews due today (one due tonight), a learning card due in 5 minutes, a relearning
  // card due in an hour (too late), a review due tomorrow, and u01-w9 answered last, not due.
  const known = progress({
    lessons: ALL_DONE,
    dialogues: DIALOGUE_DONE,
    cards: {
      ...Object.fromEntries(UNIT1_ITEMS.map((id) => [id, aged(1)])),
      "u01-w0": card({ dueAtMs: NOW - 3 * DAY_MS }),
      "u01-w1": card({ dueAtMs: NOW }),
      "u01-w2": card({ dueAtMs: NOW + 5 * 60 * MIN }),
      "u01-w3": card({ dueAtMs: NOW + DAY_MS }),
      "u02-kohv": card({ state: "learning", step: 0, dueAtMs: NOW + 5 * MIN }),
      "u02-tee": card({ state: "relearning", step: 0, dueAtMs: NOW + 60 * MIN }),
      "u01-w9": card({ lastReviewAtMs: NOW - MIN, dueAtMs: NOW + 2 * DAY_MS }),
    },
  });

  it("counts reviews due today and learning due within LEARN_AHEAD_MS, as a review shows them", () => {
    const { dueCount } = starts(known);
    expect(dueCount).toBe(4);
    expect(freshReview(PLANNER_CONTENT, known, NOW, OFFSET).session.dueAtStart).toBe(dueCount);
    const run = runKind({
      content: PLANNER_CONTENT,
      progress: known,
      startMs: NOW,
      offsetMin: OFFSET,
      kind: { kind: "review" },
    });
    const shown = new Set(run.moves.filter((m) => m.kind === "card").map((m) => m.ref));
    expect(shown).toEqual(new Set(["u01-w0", "u01-w1", "u01-w2", "u02-kohv"]));
  });

  it("ignores removed items, unknown ids and cards without a due date", () => {
    const state = progress({
      cards: {
        "u01-gone": card({ dueAtMs: NOW - DAY_MS }),
        nope: card({ dueAtMs: NOW - DAY_MS }),
        "u01-w0": card({ dueAtMs: null }),
      },
    });
    expect(starts(state).dueCount).toBe(0);
  });

  describe("with one learning card, just answered, due in 5 minutes", () => {
    const justAnswered = progress({
      lessons: ALL_DONE,
      dialogues: DIALOGUE_DONE,
      tests: { "1": { lastDay: "2026-09-22", passed: true }, ...UNIT2_PASSED },
      cards: {
        ...Object.fromEntries(UNIT1_ITEMS.map((id) => [id, aged(1)])),
        "u02-kohv": card({
          state: "learning",
          step: 1,
          lastReviewAtMs: NOW - MIN,
          dueAtMs: NOW + 5 * MIN,
        }),
      },
    });

    it("offers no review, since a review would not repeat it yet", () => {
      expect(starts(justAnswered)).toEqual({
        lessonTitle: null,
        dueCount: 0,
        hasLeftovers: false,
        test: null,
      });
      expect(freshReview(PLANNER_CONTENT, justAnswered, NOW, OFFSET).activity).toBeNull();
    });

    it("offers it once it is due now", () => {
      expect(starts(justAnswered, NOW + 5 * MIN).dueCount).toBe(1);
    });
  });
});

describe("homeStarts after a lesson left early", () => {
  it("a minute later, offers its learning cards as a review and not that lesson again", () => {
    const left = leftEarly();
    const at = left.endMs + MIN;
    const home = homeStarts(FIRST_DAY_CONTENT, left.progress, at, FIRST_DAY_OFFSET);
    // 8 cards never answered (due since the intro) and 2 of the 3 answered (due in 10 minutes);
    // the one answered last waits until it is due (plan 48).
    expect(home.dueCount).toBe(10);
    expect(home.lessonTitle).not.toBe("Lesson u01-1");
  });
});

describe("homeStarts: whenever home offers the review", () => {
  const left = leftEarly();
  const clocks = [0, 1, 5, 9, 10, 11, 15, 20, 25, 30].map((m) => left.endMs + m * MIN);

  it.each(clocks)("a fresh review's first plan is a card (at %i)", (at) => {
    const { dueCount } = homeStarts(FIRST_DAY_CONTENT, left.progress, at, FIRST_DAY_OFFSET);
    const first = freshReview(FIRST_DAY_CONTENT, left.progress, at, FIRST_DAY_OFFSET);
    expect(first.activity?.kind === "card").toBe(dueCount > 0);
  });

  it("a fresh review's first plan is a card on the hand-made states too", () => {
    const states = [
      unit1(["u01-w0"]),
      unit1([]),
      unit1([], { rest: 0, lessons: ALL_DONE, moreTests: UNIT2_PASSED }),
    ];
    for (const state of states) {
      for (const at of [NOW, NOW + LEARN_AHEAD_MS]) {
        if (starts(state, at).dueCount === 0) continue;
        expect(freshReview(PLANNER_CONTENT, state, at, OFFSET).activity?.kind).toBe("card");
      }
    }
  });
});

describe("petalsThisWeek", () => {
  // NOW is Wednesday 2026-09-30, so the week runs from Monday the 28th.
  it("counts days with a petal from Monday to today, not last week's", () => {
    const state = progress({
      days: {
        "2026-09-27": day({ practiceMs: PETAL_MS }),
        "2026-09-28": day({ practiceMs: PETAL_MS }),
        "2026-09-29": day({ practiceMs: 0 }),
        "2026-09-30": day({ practiceMs: PETAL_MS }),
      },
    });
    expect(petalsThisWeek(state, NOW, OFFSET)).toBe(2);
  });

  it("gives a petal from exactly 3 minutes, not from 1 minute or 179,999 ms", () => {
    const state = progress({
      days: {
        "2026-09-28": day({ practiceMs: 60_000 }),
        "2026-09-29": day({ practiceMs: PETAL_MS - 1 }),
        "2026-09-30": day({ practiceMs: PETAL_MS }),
      },
    });
    expect(petalsThisWeek(state, NOW, OFFSET)).toBe(1);
  });

  it("is zero for a new week with nothing yet", () => {
    expect(petalsThisWeek(progress(), NOW, OFFSET)).toBe(0);
  });

  it("counts a full week as seven", () => {
    const sunday = Date.UTC(2026, 9, 4, 12);
    const days = Object.fromEntries(
      ["09-28", "09-29", "09-30", "10-01", "10-02", "10-03", "10-04"].map((d) => [
        `2026-${d}`,
        day({ practiceMs: PETAL_MS }),
      ]),
    );
    expect(petalsThisWeek(progress({ days }), sunday, OFFSET)).toBe(7);
  });
});
