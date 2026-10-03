import { describe, expect, it } from "vitest";

import type { CardState } from "@/contracts/progress";
import {
  card,
  DAY_MS,
  NOW,
  OFFSET,
  PLANNER_CONTENT,
  progress,
  UNIT1_ITEMS,
} from "@/domain/__fixtures__/planner-content";
import { LATE_CONTENT } from "@/domain/__fixtures__/renumbered-content";
import { retrievability } from "@/domain/srs";
import {
  leeches,
  lessonStatus,
  tagLabel,
  type TagStat,
  tagStats,
  unitStatus,
  weakest,
} from "@/domain/stats";

const UNIT1_DONE = { "u01-1": "2026-09-20", "u01-2": "2026-09-21" };
const LESSON_U02 = PLANNER_CONTENT.units[1]!.lessons[0]!;
const LESSON_U01_2 = PLANNER_CONTENT.units[0]!.lessons[1]!;

// Unit 1 with `ready` settled cards and the rest still young (S < 3).
function unit1Cards(ready: number): Record<string, CardState> {
  return Object.fromEntries(
    UNIT1_ITEMS.map((id, n) => [id, n < ready ? card() : card({ stabilityDays: 2 })]),
  );
}

describe("unitStatus", () => {
  it("counts live items, learned, ready and whether every lesson is introduced", () => {
    const cards = {
      "u01-w0": card(),
      "u01-w1": card({ stabilityDays: 3 }),
      "u01-w2": card({ stabilityDays: 2.9 }),
      "u01-w3": card({ state: "relearning", step: 0, stabilityDays: 5 }),
      "u01-w4": card({ state: "learning", step: 0, stabilityDays: null }),
      "u01-gone": card(),
    };
    const state = progress({ cards, lessons: { "u01-1": "2026-09-20" } });
    expect(unitStatus(PLANNER_CONTENT, state, 1)).toEqual({
      items: 10,
      learned: 5,
      ready: 2,
      done: false,
      solid: false,
    });
  });

  it("is solid once done with 70% ready", () => {
    const state = progress({ cards: unit1Cards(7), lessons: UNIT1_DONE });
    expect(unitStatus(PLANNER_CONTENT, state, 1)).toMatchObject({
      ready: 7,
      done: true,
      solid: true,
    });
  });

  it("is not solid with every item ready but a lesson left", () => {
    const state = progress({ cards: unit1Cards(10), lessons: { "u01-1": "2026-09-20" } });
    expect(unitStatus(PLANNER_CONTENT, state, 1)).toMatchObject({ ready: 10, solid: false });
  });
});

describe("lessonStatus", () => {
  it("offers the first lesson not yet introduced", () => {
    // The first lesson of the day in unit 1: early, so no time check either.
    expect(lessonStatus(PLANNER_CONTENT, progress(), NOW, OFFSET)).toEqual({
      ok: true,
      lesson: PLANNER_CONTENT.units[0]!.lessons[0],
      early: true,
    });
  });

  it("does not gate a lesson inside the unit being learned", () => {
    const state = progress({ cards: unit1Cards(0), lessons: { "u01-1": "2026-09-20" } });
    expect(lessonStatus(PLANNER_CONTENT, state, NOW, OFFSET)).toEqual({
      ok: true,
      lesson: LESSON_U01_2,
      early: true,
    });
  });

  // The gate and the load check as units 4 and 5 (LATE_CONTENT): in units 1 to
  // 3 the first lesson of a day skips both (stats-early-units.test.ts).
  it("opens the gate at exactly 70% ready", () => {
    const state = progress({ cards: unit1Cards(7), lessons: UNIT1_DONE });
    expect(lessonStatus(LATE_CONTENT, state, NOW, OFFSET)).toEqual({
      ok: true,
      lesson: LESSON_U02,
    });
  });

  it("closes the gate below 70% ready", () => {
    const state = progress({ cards: unit1Cards(6), lessons: UNIT1_DONE });
    expect(lessonStatus(LATE_CONTENT, state, NOW, OFFSET)).toEqual({
      ok: false,
      reason: "gate",
      lesson: LESSON_U02,
      unit: 4,
      ready: 6,
      need: 7,
    });
  });

  it("is finished when every lesson is introduced", () => {
    const lessons = { ...UNIT1_DONE, "u02-1": "2026-09-30" };
    expect(lessonStatus(PLANNER_CONTENT, progress({ lessons }), NOW, OFFSET)).toEqual({
      ok: false,
      reason: "finished",
    });
  });

  describe("load check", () => {
    // 60 s per review leaves room for 4 reviews a day.
    const slow = { recentAnswerMs: [60_000], lessons: UNIT1_DONE };

    it("holds the lesson back when projected reviews exceed the daily capacity", () => {
      // Today's 10 new cards plus the lesson's 3.
      const cards = unit1Cards(10);
      for (const id of UNIT1_ITEMS) cards[id] = { ...cards[id]!, introducedAtMs: NOW };
      expect(lessonStatus(LATE_CONTENT, progress({ ...slow, cards }), NOW, OFFSET)).toEqual({
        ok: false,
        reason: "load",
        lesson: LESSON_U02,
        projected: 13,
        cap: 4,
      });
    });

    it("allows the lesson when projected reviews just fit", () => {
      const cards = { ...unit1Cards(10), "u01-w0": card({ introducedAtMs: NOW - DAY_MS / 4 }) };
      expect(lessonStatus(LATE_CONTENT, progress({ ...slow, cards }), NOW, OFFSET)).toEqual({
        ok: true,
        lesson: LESSON_U02,
      });
    });

    it("counts the busiest coming day but not today", () => {
      const cards = unit1Cards(10);
      cards["u01-w0"] = card({ dueAtMs: NOW });
      cards["u01-w1"] = card({ dueAtMs: NOW + 3 * DAY_MS });
      cards["u01-w2"] = card({ dueAtMs: NOW + 3 * DAY_MS });
      expect(lessonStatus(LATE_CONTENT, progress({ ...slow, cards }), NOW, OFFSET)).toEqual({
        ok: false,
        reason: "load",
        lesson: LESSON_U02,
        projected: 5,
        cap: 4,
      });
    });

    // Each base state projects exactly the cap of 4; one more card would mean "load".
    it("does not count a removed item's card due tomorrow", () => {
      const cards = {
        ...unit1Cards(10),
        "u01-w0": card({ introducedAtMs: NOW }),
        "u01-gone": card({ dueAtMs: NOW + DAY_MS }),
      };
      expect(lessonStatus(LATE_CONTENT, progress({ ...slow, cards }), NOW, OFFSET)).toEqual({
        ok: true,
        lesson: LESSON_U02,
      });
    });

    it("does not count a removed item's card introduced today", () => {
      const cards = {
        ...unit1Cards(10),
        "u01-w0": card({ dueAtMs: NOW + DAY_MS }),
        "u01-gone": card({ introducedAtMs: NOW }),
      };
      expect(lessonStatus(LATE_CONTENT, progress({ ...slow, cards }), NOW, OFFSET)).toEqual({
        ok: true,
        lesson: LESSON_U02,
      });
    });
  });
});

describe("tagLabel", () => {
  it("uses the content label, then the mode label, then the tag", () => {
    expect(tagLabel(PLANNER_CONTENT, "g:case")).toBe("Cases");
    expect(tagLabel(PLANNER_CONTENT, "m:cloze")).toBe("Exercise: fill the gap");
    expect(tagLabel(PLANNER_CONTENT, "s:unknown")).toBe("s:unknown");
  });
});

describe("tagStats", () => {
  it("reports accuracy, count and mean recall of the tag's cards past learning", () => {
    const fresh = card({ lastReviewAtMs: NOW - DAY_MS });
    const old = card({ lastReviewAtMs: NOW - 9 * DAY_MS });
    const cards = {
      "u01-w0": fresh,
      "u01-w1": old,
      "u01-w2": card({ state: "learning", step: 0 }),
      "u01-gone": card(),
    };
    const tags = {
      "g:greeting": { accuracy: 0.8, count: 12 },
      "t:food": { accuracy: 0.5, count: 2 },
      "m:produce": { accuracy: 0.9, count: 30 },
    };
    const stats = tagStats(PLANNER_CONTENT, progress({ cards, tags }), NOW, OFFSET);
    const recall = (retrievability(fresh, NOW, OFFSET) + retrievability(old, NOW, OFFSET)) / 2;
    expect(stats).toEqual([
      { tag: "g:greeting", label: "Greetings", accuracy: 0.8, count: 12, recall },
      { tag: "t:food", label: "Food", accuracy: 0.5, count: 2, recall: null },
      {
        tag: "m:produce",
        label: "Exercise: English → Estonian",
        accuracy: 0.9,
        count: 30,
        recall: null,
      },
    ]);
    expect(recall).toBeGreaterThan(0);
    expect(recall).toBeLessThan(1);
  });
});

describe("weakest", () => {
  const stat = (tag: string, accuracy: number, count: number, recall: number | null): TagStat => ({
    tag,
    label: tag,
    accuracy,
    count,
    recall,
  });
  const stats = [
    stat("g:a", 0.9, 10, 0.9),
    stat("g:b", 0.5, 10, null),
    stat("g:c", 0.5, 10, 0.6),
    stat("g:d", 0.1, 4, 0.1),
    stat("t:e", 0.2, 10, 0.5),
  ];

  it("sorts tags with at least 5 answers by accuracy, then recall", () => {
    expect(weakest(stats).map((s) => s.tag)).toEqual(["t:e", "g:c", "g:b", "g:a"]);
  });

  it("filters by prefix and a custom minimum", () => {
    expect(weakest(stats, "g:", 1).map((s) => s.tag)).toEqual(["g:d", "g:c", "g:b", "g:a"]);
  });
});

describe("leeches", () => {
  it("lists live cards with 5 lapses or more and their last wrong answers", () => {
    const cards = {
      "u01-w0": card({ lapses: 5, lastWrongAnswers: ["a", "b", "c"] }),
      "u01-w1": card({ lapses: 4 }),
      "u01-gone": card({ lapses: 9 }),
    };
    expect(leeches(PLANNER_CONTENT, progress({ cards }))).toEqual([
      {
        id: "u01-w0",
        item: PLANNER_CONTENT.units[0]!.lessons[0]!.items[0],
        lapses: 5,
        wrong: ["a", "b", "c"],
      },
    ]);
  });
});
