import { describe, expect, it } from "vitest";

import type { ProgressState } from "@/contracts/progress";
import {
  card,
  DAY_MS,
  NOW,
  OFFSET,
  PLANNER_CONTENT,
  progress,
} from "@/domain/__fixtures__/planner-content";

import { keepGoingKind, kindLabel, type KindParams, sessionKindFrom } from "./session-kind";

const at = (state: ProgressState) => ({
  content: PLANNER_CONTENT,
  progress: state,
  nowMs: NOW,
  offsetMin: OFFSET,
});

// A new learner: lesson u01-1 may start.
const FRESH = progress();
// Unit 1 introduced, u02-1 not: the next lesson is there to start.
const UNIT_ONE = progress({ lessons: { "u01-1": "2026-09-20", "u01-2": "2026-09-21" } });
// Every lesson introduced and the dialogue played, no card at all: nothing to start.
const ALL_DONE = progress({
  lessons: { "u01-1": "2026-09-20", "u01-2": "2026-09-21", "u02-1": "2026-09-22" },
  dialogues: { "u01-dialogue": { day: "2026-09-22", score: 0, of: 1 } },
});

const params = (kind: string | null, lesson: string | null = null): KindParams => ({
  kind,
  lesson,
});

describe("the session's kind from the URL", () => {
  it("reads each kind", () => {
    expect(sessionKindFrom(params("lesson"), at(FRESH))).toEqual({ kind: "lesson" });
    expect(sessionKindFrom(params("review"), at(FRESH))).toEqual({ kind: "review" });
    expect(sessionKindFrom(params("practice", "u01-2"), at(UNIT_ONE))).toEqual({
      kind: "practice",
      lessonId: "u01-2",
    });
  });

  it("makes no kind a lesson when one is available", () => {
    expect(sessionKindFrom(params(null), at(FRESH))).toEqual({ kind: "lesson" });
  });

  it("makes no kind a review when no lesson is available", () => {
    expect(sessionKindFrom(params(null), at(ALL_DONE))).toEqual({ kind: "review" });
  });

  it("reads an unknown kind as no kind", () => {
    expect(sessionKindFrom(params("quiz"), at(FRESH))).toEqual({ kind: "lesson" });
    expect(sessionKindFrom(params("quiz"), at(ALL_DONE))).toEqual({ kind: "review" });
  });

  it("makes a lesson a review when no lesson is available", () => {
    expect(sessionKindFrom(params("lesson"), at(ALL_DONE))).toEqual({ kind: "review" });
  });

  it("makes a practice without a lesson, or of one not introduced or unknown, a review", () => {
    expect(sessionKindFrom(params("practice"), at(UNIT_ONE))).toEqual({ kind: "review" });
    expect(sessionKindFrom(params("practice", "u02-1"), at(UNIT_ONE))).toEqual({
      kind: "review",
    });
    expect(sessionKindFrom(params("practice", "u09-9"), at(UNIT_ONE))).toEqual({
      kind: "review",
    });
  });
});

describe("a test's kind from the URL", () => {
  const test = (unit: string | null, mode: string | null): KindParams => ({
    kind: "test",
    lesson: null,
    unit,
    mode,
  });

  it("reads a gate test and a test-out of a unit", () => {
    expect(sessionKindFrom(test("1", "gate"), at(UNIT_ONE))).toEqual({
      kind: "test",
      unit: 1,
      mode: "gate",
    });
    expect(sessionKindFrom(test("12", "out"), at(FRESH))).toEqual({
      kind: "test",
      unit: 12,
      mode: "out",
    });
  });

  it("reads a test with a bad unit as no kind", () => {
    for (const unit of [null, "", "0", "-1", "1.5", "01", "x", "100", "1e1"]) {
      expect(sessionKindFrom(test(unit, "gate"), at(FRESH))).toEqual({ kind: "lesson" });
      expect(sessionKindFrom(test(unit, "gate"), at(ALL_DONE))).toEqual({ kind: "review" });
    }
  });

  it("reads a test with a bad or missing mode as no kind", () => {
    for (const mode of [null, "", "quiz", "GATE"]) {
      expect(sessionKindFrom(test("1", mode), at(FRESH))).toEqual({ kind: "lesson" });
    }
    expect(sessionKindFrom(params("test"), at(ALL_DONE))).toEqual({ kind: "review" });
  });
});

describe("what keep going starts", () => {
  it("starts a lesson when one is available, even with cards due", () => {
    const due = { ...FRESH, cards: { "u01-w0": card({ dueAtMs: NOW }) } };
    expect(keepGoingKind(at(due))).toEqual({ kind: "lesson" });
  });

  it("starts a review when no lesson is available and cards are due", () => {
    const due = { ...ALL_DONE, cards: { "u01-w0": card({ dueAtMs: NOW }) } };
    expect(keepGoingKind(at(due))).toEqual({ kind: "review" });
  });

  it("starts a review of leftovers when no lesson is available and nothing is due", () => {
    const weak = card({ lastReviewAtMs: NOW - 9 * DAY_MS, dueAtMs: NOW + DAY_MS });
    expect(keepGoingKind(at({ ...ALL_DONE, cards: { "u01-w0": weak } }))).toEqual({
      kind: "review",
    });
  });

  it("starts nothing with no lesson, nothing due and no leftovers", () => {
    expect(keepGoingKind(at(ALL_DONE))).toBeNull();
  });
});

describe("the top bar's name of the kind", () => {
  it("says New lesson for a lesson and Review for a review and a practice", () => {
    expect(kindLabel({ kind: "lesson" })).toBe("New lesson");
    expect(kindLabel({ kind: "review" })).toBe("Review");
    expect(kindLabel({ kind: "practice", lessonId: "u01-1" })).toBe("Review");
  });
});
