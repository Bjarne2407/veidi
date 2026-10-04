import { describe, expect, it } from "vitest";

import type { UnitTestEvent } from "@/contracts/events";
import { UNIT_TEST_SIZE } from "@/contracts/progress";
import { DAY_MS, NOW, OFFSET, progress } from "@/domain/__fixtures__/planner-content";
import { itemsOf, TEST_CONTENT } from "@/domain/__fixtures__/unit-test-content";
import { passedScores, type TestQuestion, testScore, unitTest } from "@/domain/unit-test";

const PROGRESS = progress();
const sample = (unit: number, nowMs = NOW, offsetMin = OFFSET): TestQuestion[] =>
  unitTest(TEST_CONTENT, PROGRESS, unit, nowMs, offsetMin);

// Questions per lesson, read off the lesson id in the item id.
const perLesson = (questions: readonly TestQuestion[]): Record<string, number> => {
  const counts: Record<string, number> = {};
  for (const q of questions) {
    const lesson = q.id.slice(0, q.id.lastIndexOf("-"));
    counts[lesson] = (counts[lesson] ?? 0) + 1;
  }
  return counts;
};

// 30 days from NOW, for checks that should hold on any day.
const DAYS = Array.from({ length: 30 }, (_, d) => NOW + d * DAY_MS);

describe("unit test sample", () => {
  it("asks 7, 7 and 6 questions in a 3-lesson unit, earlier lessons first", () => {
    const questions = sample(1);
    expect(questions).toHaveLength(UNIT_TEST_SIZE);
    expect(perLesson(questions)).toEqual({ "u01-1": 7, "u01-2": 7, "u01-3": 6 });
  });

  it("asks 5 questions from each lesson of a 4-lesson unit", () => {
    const questions = sample(2);
    expect(questions).toHaveLength(UNIT_TEST_SIZE);
    expect(perLesson(questions)).toEqual({ "u02-1": 5, "u02-2": 5, "u02-3": 5, "u02-4": 5 });
  });

  it("puts the questions in lesson order", () => {
    const lessons = sample(2).map((q) => q.id.slice(0, 5));
    expect(lessons).toEqual([...lessons].sort());
  });

  it("never asks a removed item or the same item twice", () => {
    for (const nowMs of DAYS) {
      for (const unit of [1, 2, 3, 4]) {
        const ids = sample(unit, nowMs).map((q) => q.id);
        expect(ids.some((id) => id.endsWith("-gone"))).toBe(false);
        expect(new Set(ids).size).toBe(ids.length);
      }
    }
  });

  it("types every question, never tiles, and fills a gap only on items that have one", () => {
    const items = new Map([1, 2].flatMap(itemsOf).map((i) => [i.id, i]));
    const modes = new Set<string>();
    for (const nowMs of DAYS) {
      for (const q of [...sample(1, nowMs), ...sample(2, nowMs)]) {
        modes.add(q.mode);
        expect(q.mode).not.toBe("tiles");
        if (q.mode === "cloze") expect(items.get(q.id)?.cloze).toBeDefined();
      }
    }
    expect(modes).toEqual(new Set(["cloze", "produce", "dictate"]));
  });

  it("keeps P15's mode shares over many samples", () => {
    const counts: Record<string, number> = { cloze: 0, produce: 0, dictate: 0 };
    let gaps = 0;
    const items = new Map(itemsOf(1).map((i) => [i.id, i]));
    for (let d = 0; d < 200; d++) {
      for (const q of sample(1, NOW + d * DAY_MS)) {
        counts[q.mode] = (counts[q.mode] ?? 0) + 1;
        if (items.get(q.id)?.cloze) gaps += 1;
      }
    }
    const n = 200 * UNIT_TEST_SIZE;
    expect(Math.abs((counts.dictate ?? 0) / n - 0.25)).toBeLessThanOrEqual(0.05);
    // About 40% of the questions on items with a gap fill the gap.
    expect(Math.abs((counts.cloze ?? 0) / gaps - 0.4)).toBeLessThanOrEqual(0.05);
  });

  it("asks the same sample all day, across the 4 am rollover's day and a new offset", () => {
    const morning = Date.UTC(2026, 8, 30, 1, 30); // 04:30 in Tallinn
    const night = Date.UTC(2026, 8, 30, 22, 0); // 01:00 the next night in Tallinn
    const first = sample(1, morning);
    expect(sample(1, NOW)).toEqual(first);
    expect(sample(1, night)).toEqual(first);
    // 23:00 in Lisbon (+60) on the same calendar day.
    expect(sample(1, Date.UTC(2026, 8, 30, 22, 0), 60)).toEqual(first);
  });

  it("asks a different sample the next day, at least 5 of 20 changed on a 52-item unit", () => {
    for (const nowMs of DAYS) {
      const today = new Set(sample(1, nowMs).map((q) => q.id));
      const tomorrow = sample(1, nowMs + DAY_MS).map((q) => q.id);
      expect(tomorrow.filter((id) => !today.has(id)).length).toBeGreaterThanOrEqual(5);
    }
  });

  it("asks a different sample for another unit on the same day", () => {
    expect(sample(1).map((q) => q.id)).not.toEqual(sample(2).map((q) => q.id));
  });

  it("asks every live item of a unit with fewer than 20", () => {
    const live = itemsOf(3).filter((i) => !i.removed);
    const ids = sample(3).map((q) => q.id);
    expect(ids).toHaveLength(12);
    expect(new Set(ids)).toEqual(new Set(live.map((i) => i.id)));
  });

  it("gives a short lesson's shortfall to the other lessons", () => {
    const questions = sample(4);
    expect(questions).toHaveLength(UNIT_TEST_SIZE);
    expect(perLesson(questions)).toEqual({ "u04-1": 2, "u04-2": 9, "u04-3": 9 });
  });

  it("has no questions for a unit that doesn't exist", () => {
    expect(sample(9)).toEqual([]);
  });
});

describe("unit test score", () => {
  const unit1 = TEST_CONTENT.units[0];
  const live = (unit: number) =>
    itemsOf(unit)
      .filter((item) => !item.removed)
      .map((item) => item.id);
  const score = (asked: string[], almost: string[] = [], missed: string[] = []) =>
    testScore(unit1, { asked, almost, missed });

  it("counts a right answer 1, a typo half and a miss nothing, passing at 16", () => {
    const asked = live(1).slice(0, 20);
    expect(score(asked, asked.slice(0, 1), asked.slice(1, 4))).toEqual({
      score: 16.5,
      of: 20,
      passed: true,
    });
    expect(score(asked, asked.slice(0, 1), asked.slice(1, 5))).toEqual({
      score: 15.5,
      of: 20,
      passed: false,
    });
  });

  it("leaves out asked ids of another unit, of a removed item or unknown", () => {
    const gone = itemsOf(1).find((item) => item.removed)!.id;
    const asked = [...live(1).slice(0, 4), ...live(2).slice(0, 16), gone, "u09-1-01"];
    expect(score(asked)).toEqual({ score: 4, of: 4, passed: false });
  });

  it("scores nothing for a unit that doesn't exist", () => {
    expect(testScore(undefined, { asked: live(1), almost: [], missed: [] })).toEqual({
      score: 0,
      of: 0,
      passed: false,
    });
  });
});

describe("passed scores", () => {
  const live = (unit: number) =>
    itemsOf(unit)
      .filter((item) => !item.removed)
      .map((item) => item.id);
  // A unit test event that missed `wrong` of 20 asked, at `at`, id ending in `n`.
  const test = (unit: number, wrong: number, at: number, n = 1, mode: "gate" | "out" = "gate") => {
    const asked = live(unit).slice(0, 20);
    return {
      id: `019a0000-0000-7000-8000-${String(n).padStart(12, "0")}`,
      at,
      offsetMin: 0,
      kind: "test",
      ref: "unit",
      data: { unit, mode, asked, almost: [], missed: asked.slice(0, wrong) },
    } satisfies UnitTestEvent;
  };

  it("keeps each unit's last passed score, gate or test-out, in any order", () => {
    const events = [test(1, 1, NOW + 2 * DAY_MS), test(1, 2, NOW), test(2, 0, NOW, 2, "out")];
    expect(passedScores(TEST_CONTENT, events)).toEqual({ 1: 19, 2: 20 });
    const reversed = [test(1, 2, NOW), test(1, 1, NOW + 2 * DAY_MS)];
    expect(passedScores(TEST_CONTENT, reversed)).toEqual({ 1: 19 });
  });

  it("skips a failed test after a pass and leaves out a unit never passed", () => {
    const events = [test(1, 2, NOW), test(1, 9, NOW + DAY_MS), test(2, 5, NOW)];
    expect(passedScores(TEST_CONTENT, events)).toEqual({ 1: 18 });
  });

  it("breaks a tie on the same time by the larger id", () => {
    const events = [test(1, 0, NOW, 3), test(1, 4, NOW, 2)];
    expect(passedScores(TEST_CONTENT, events)).toEqual({ 1: 20 });
    const reversed = [test(1, 4, NOW, 2), test(1, 0, NOW, 3)];
    expect(passedScores(TEST_CONTENT, reversed)).toEqual({ 1: 20 });
  });
});
