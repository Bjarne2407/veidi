// Decision P19 and P4 as amended 2026-10-03 (plan 57): a unit's test opens
// the next unit; the stability gate and the early-units exception are gone.
// Replaces stats-early-units.test.ts. Today is 2026-09-30 (NOW).
import { describe, expect, it } from "vitest";

import type { CardState, ProgressState } from "@/contracts/progress";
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
import { LATE_CONTENT, renumbered } from "@/domain/__fixtures__/renumbered-content";
import { itemsOf, TEST_CONTENT } from "@/domain/__fixtures__/unit-test-content";
import { lessonStatus, testStatus } from "@/domain/stats";

const TODAY = "2026-09-30";
const YESTERDAY = "2026-09-29";
const NEXT = PLANNER_CONTENT.units[1]!.lessons[0]!;
const UNIT1_DONE = { "u01-1": "2026-09-19", "u01-2": "2026-09-20" };
const passed = (unit: number, lastDay = "2026-09-21") => ({
  [String(unit)]: { lastDay, passed: true },
});
const failed = (unit: number, lastDay: string) => ({ [String(unit)]: { lastDay, passed: false } });

// Every unit 1 item settled far past the old 70% stability gate.
const SETTLED: Record<string, CardState> = Object.fromEntries(
  UNIT1_ITEMS.map((id) => [id, card()]),
);

const unit1Done = (fields: Partial<ProgressState> = {}): ProgressState =>
  progress({ cards: SETTLED, lessons: UNIT1_DONE, ...fields });

const status = (state: ProgressState, nowMs = NOW) =>
  lessonStatus(PLANNER_CONTENT, state, nowMs, OFFSET);

describe("lessonStatus: the unit test opens the next unit", () => {
  it("holds unit 2 back while unit 1 is fully introduced and settled but not tested", () => {
    expect(status(unit1Done())).toEqual({ ok: false, reason: "test", unit: 1 });
  });

  it("opens unit 2 once unit 1's test is passed", () => {
    expect(status(unit1Done({ tests: passed(1) }))).toEqual({ ok: true, lesson: NEXT });
  });

  it("opens unit 2 after a passed test with no unit 1 card settled", () => {
    expect(status(progress({ lessons: UNIT1_DONE, tests: passed(1) }))).toEqual({
      ok: true,
      lesson: NEXT,
    });
  });

  it("holds unit 2 back after a failed test, today and the next day", () => {
    const state = unit1Done({ tests: failed(1, TODAY) });
    expect(status(state)).toEqual({ ok: false, reason: "test", unit: 1 });
    expect(status(state, NOW + DAY_MS)).toEqual({ ok: false, reason: "test", unit: 1 });
  });

  it.each([2, 3, 4])(
    "holds unit %i's first lesson as the day's first lesson too, with no early-units exception",
    (unit) => {
      const content = renumbered(unit - 2);
      const state = unit1Done();
      expect(lessonStatus(content, state, NOW, OFFSET)).toEqual({
        ok: false,
        reason: "test",
        unit: unit - 1,
      });
      const open = { ...state, tests: passed(unit - 1) };
      expect(lessonStatus(content, open, NOW, OFFSET)).toEqual({ ok: true, lesson: NEXT });
    },
  );

  it("never gates the first unit, whatever its number", () => {
    expect(lessonStatus(LATE_CONTENT, progress(), NOW, OFFSET)).toEqual({
      ok: true,
      lesson: PLANNER_CONTENT.units[0]!.lessons[0],
    });
  });

  it("holds an overdue lesson back behind a test that isn't passed", () => {
    const practised = day({ practiceMs: 5 * 60_000, reviews: 20 });
    const days = Object.fromEntries(
      ["2026-09-25", "2026-09-26", "2026-09-27", "2026-09-28", "2026-09-29"].map((k) => [
        k,
        practised,
      ]),
    );
    expect(status(unit1Done({ days, tests: failed(1, YESTERDAY) }))).toEqual({
      ok: false,
      reason: "test",
      unit: 1,
    });
    expect(status(unit1Done({ days, tests: passed(1) }))).toEqual({
      ok: true,
      lesson: NEXT,
      overdue: true,
    });
  });

  it("holds unit 3 behind unit 1's test after a test-out of unit 2 while unit 1 was half done", () => {
    // P4 and P19 as amended 2026-10-04: every earlier unit must be passed.
    const unit2Out = Object.fromEntries(TEST_CONTENT.units[1]!.lessons.map((l) => [l.id, TODAY]));
    const halfDone = progress({
      lessons: { "u01-1": "2026-09-19", ...unit2Out },
      tests: passed(2, TODAY),
    });
    const at = (state: ProgressState) => lessonStatus(TEST_CONTENT, state, NOW, OFFSET);
    expect(at(halfDone)).toEqual({ ok: true, lesson: TEST_CONTENT.units[0]!.lessons[1] });
    const unit1In = {
      ...halfDone,
      lessons: { ...halfDone.lessons, "u01-2": YESTERDAY, "u01-3": YESTERDAY },
    };
    expect(at(unit1In)).toEqual({ ok: false, reason: "test", unit: 1 });
    const unit1Passed = { ...unit1In, tests: { ...unit1In.tests, ...passed(1, TODAY) } };
    expect(at(unit1Passed)).toEqual({ ok: true, lesson: TEST_CONTENT.units[2]!.lessons[0] });
  });

  describe("load check", () => {
    // Unit 1 passed, unit 2 tested out of today: its 40 items got cards today.
    const testedOut = (cardFields: Partial<CardState>): ProgressState => {
      const cards = Object.fromEntries(
        itemsOf(2)
          .filter((item) => !item.removed)
          .map((item) => [item.id, card({ introducedAtMs: NOW, ...cardFields })]),
      );
      const lessons = Object.fromEntries(
        TEST_CONTENT.units
          .filter((u) => u.unit <= 2)
          .flatMap((u) => u.lessons)
          .map((l) => [l.id, TODAY]),
      );
      return progress({ cards, lessons, tests: { ...passed(1), ...passed(2, TODAY) } });
    };
    const U03_1 = TEST_CONTENT.units[2]!.lessons[0]!;

    it("does not count 40 test-out cards in review introduced today", () => {
      const state = testedOut({ dueAtMs: NOW + 8 * DAY_MS });
      expect(Object.keys(state.cards)).toHaveLength(40);
      expect(lessonStatus(TEST_CONTENT, state, NOW, OFFSET)).toEqual({ ok: true, lesson: U03_1 });
    });

    it("counts the same 40 cards while they are still learning", () => {
      const learning = { state: "learning" as const, step: 0, stabilityDays: null, dueAtMs: NOW };
      // 40 new today plus u03-1's 4 live items, against 24 a day at 10 s a review.
      expect(lessonStatus(TEST_CONTENT, testedOut(learning), NOW, OFFSET)).toEqual({
        ok: false,
        reason: "load",
        lesson: U03_1,
        projected: 44,
        cap: 24,
      });
    });
  });
});

describe("testStatus: the gate test", () => {
  const gate = (state: ProgressState, nowMs = NOW) =>
    testStatus(PLANNER_CONTENT, state, nowMs, OFFSET).gate;

  it("offers none before a unit is fully introduced", () => {
    expect(gate(progress())).toBeNull();
    expect(gate(progress({ lessons: { "u01-1": "2026-09-19" } }))).toBeNull();
  });

  it("offers the test of a fully introduced unit right away", () => {
    const lessons = { "u01-1": "2026-09-19", "u01-2": TODAY };
    expect(gate(progress({ lessons }))).toEqual({ unit: 1, today: false });
  });

  it("says a failed test was tried today, and not any more the next day", () => {
    const state = unit1Done({ tests: failed(1, TODAY) });
    expect(gate(state)).toEqual({ unit: 1, today: true });
    // 4 am the next day in Tallinn.
    const rollover = Date.UTC(2026, 9, 1, 1, 0);
    expect(gate(state, rollover - 1)).toEqual({ unit: 1, today: true });
    expect(gate(state, rollover)).toEqual({ unit: 1, today: false });
  });

  it("offers none once the test is passed", () => {
    expect(gate(unit1Done({ tests: passed(1, TODAY) }))).toBeNull();
  });

  it("offers the lowest unit whose test isn't passed", () => {
    const lessons = { ...UNIT1_DONE, "u02-1": "2026-09-22" };
    expect(gate(progress({ lessons }))).toEqual({ unit: 1, today: false });
    expect(gate(progress({ lessons, tests: passed(1) }))).toEqual({ unit: 2, today: false });
  });
});

describe("testStatus: test-out", () => {
  const outFor = (state: ProgressState, unit: number) =>
    testStatus(PLANNER_CONTENT, state, NOW, OFFSET).outFor(unit);

  it("is open for a unit with no lesson introduced", () => {
    expect(outFor(progress(), 1)).toBe(true);
    expect(outFor(progress(), 2)).toBe(true);
  });

  it("is open on a started unit and on one with every lesson introduced", () => {
    expect(outFor(progress({ lessons: { "u01-1": "2026-09-19" } }), 1)).toBe(true);
    expect(outFor(progress({ lessons: UNIT1_DONE }), 1)).toBe(true);
  });

  it("is closed on a started unit tried today", () => {
    const started = { lessons: { "u01-1": "2026-09-19" }, tests: failed(1, TODAY) };
    expect(outFor(progress(started), 1)).toBe(false);
  });

  it("is closed the day a test-out failed, and open again the next day", () => {
    expect(outFor(progress({ tests: failed(2, TODAY) }), 2)).toBe(false);
    expect(outFor(progress({ tests: failed(2, YESTERDAY) }), 2)).toBe(true);
  });

  it("is closed for a passed unit and for a unit not in the content", () => {
    expect(outFor(progress({ tests: passed(2, YESTERDAY) }), 2)).toBe(false);
    expect(outFor(progress(), 3)).toBe(false);
  });
});
