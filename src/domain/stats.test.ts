import { describe, expect, it } from "vitest";

import { eventSchema } from "@/contracts/events";
import { type CardState, progressStateSchema } from "@/contracts/progress";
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
import { deepFreeze, nextId } from "@/domain/__fixtures__/reducer-content";
import { replay } from "@/domain/reducer";
import {
  coverage,
  dailyCapacity,
  dueForecast,
  hasPetal,
  leeches,
  lessonStatus,
  PETAL_MS,
  runway,
  secPerReview,
  streak,
  tagStats,
  unitStatus,
  weakest,
} from "@/domain/stats";

const MIN = 60_000;

describe("fixtures", () => {
  it("builds valid progress states", () => {
    const state = progress({ cards: { a: card() }, days: { "2026-09-30": day({ fresh: 2 }) } });
    expect(() => progressStateSchema.parse(state)).not.toThrow();
  });
});

describe("secPerReview", () => {
  it("defaults to 10 s without answers", () => {
    expect(secPerReview(progress())).toBe(10);
  });

  it("takes the upper median of recent answers in seconds", () => {
    expect(secPerReview(progress({ recentAnswerMs: [6_000, 8_000] }))).toBe(8);
    expect(secPerReview(progress({ recentAnswerMs: [9_000, 5_000, 7_000] }))).toBe(7);
  });

  it("ignores answers without a time", () => {
    expect(secPerReview(progress({ recentAnswerMs: [0, 0, 12_000] }))).toBe(12);
  });

  it("caps each answer at 60 s", () => {
    expect(secPerReview(progress({ recentAnswerMs: [300_000, 300_000, 5_000] }))).toBe(60);
  });

  it("never goes below 4 s", () => {
    expect(secPerReview(progress({ recentAnswerMs: [2_000, 3_000] }))).toBe(4);
  });
});

describe("dueForecast", () => {
  const forecast = (cards: Record<string, CardState>, nowMs = NOW, offsetMin = OFFSET, days = 7) =>
    dueForecast(PLANNER_CONTENT, progress({ cards }), nowMs, offsetMin, days);

  it("counts cards per day for the next 7 days, overdue as today", () => {
    const cards = {
      "u01-w0": card({ dueAtMs: NOW - 3 * DAY_MS }),
      "u01-w1": card({ dueAtMs: NOW }),
      "u01-w2": card({ dueAtMs: NOW + DAY_MS }),
      "u01-w3": card({ dueAtMs: NOW + 6 * DAY_MS }),
      "u01-w4": card({ dueAtMs: NOW + 7 * DAY_MS }),
      "u01-w5": card({ dueAtMs: null }),
    };
    expect(forecast(cards)).toEqual([2, 1, 0, 0, 0, 0, 1]);
  });

  it("takes a custom number of days", () => {
    const cards = {
      "u01-w0": card({ dueAtMs: NOW + DAY_MS }),
      "u01-w1": card({ dueAtMs: NOW + 2 * DAY_MS }),
    };
    expect(forecast(cards, NOW, OFFSET, 2)).toEqual([0, 1]);
  });

  it("leaves out cards of removed or unknown items", () => {
    const cards = {
      "u01-gone": card({ dueAtMs: NOW + DAY_MS }),
      "not-in-content": card({ dueAtMs: NOW - DAY_MS }),
      "u01-w0": card({ dueAtMs: NOW + DAY_MS }),
    };
    expect(forecast(cards).slice(0, 2)).toEqual([0, 1]);
  });

  it("puts a card due after 4 am local on the next day", () => {
    // 00:30 UTC is 03:30 in Tallinn, still 2026-09-29.
    const now = Date.UTC(2026, 8, 30, 0, 30);
    const cards = {
      "u01-w0": card({ dueAtMs: Date.UTC(2026, 8, 30, 0, 59) }),
      "u01-w1": card({ dueAtMs: Date.UTC(2026, 8, 30, 1, 0) }),
    };
    expect(forecast(cards, now, 180).slice(0, 2)).toEqual([1, 1]);
    // In UTC both are before 4 am on the same day.
    expect(forecast(cards, now, 0).slice(0, 2)).toEqual([2, 0]);
  });
});

describe("dailyCapacity", () => {
  it("assumes 5 minutes without practice history", () => {
    // 5 min × 60 × 0.8 / 10 s
    expect(dailyCapacity(progress(), NOW, OFFSET)).toBe(24);
  });

  it("raises a short practice median to 5 minutes", () => {
    const days = {
      "2026-09-30": day({ practiceMs: 2 * MIN }),
      "2026-09-29": day({ practiceMs: MIN }),
    };
    expect(dailyCapacity(progress({ days }), NOW, OFFSET)).toBe(24);
  });

  it("uses the median minutes practised over the last 14 days", () => {
    const days = {
      "2026-09-30": day({ practiceMs: 20 * MIN }),
      "2026-09-20": day({ practiceMs: 20 * MIN }),
      "2026-09-17": day({ practiceMs: 8 * MIN }),
      // 14 days ago, outside the window.
      "2026-09-16": day({ practiceMs: 90 * MIN }),
      "2026-09-15": day({ practiceMs: 90 * MIN }),
    };
    expect(dailyCapacity(progress({ days }), NOW, OFFSET)).toBe(96);
  });

  it("fits fewer reviews when answers are slow", () => {
    expect(dailyCapacity(progress({ recentAnswerMs: [60_000] }), NOW, OFFSET)).toBe(4);
  });
});

describe("streak", () => {
  const practised = day({ practiceMs: PETAL_MS });

  it("counts practised days in a row up to today", () => {
    const days = { "2026-09-30": practised, "2026-09-29": practised, "2026-09-27": practised };
    expect(streak(progress({ days }), NOW, OFFSET)).toBe(2);
  });

  it("keeps yesterday's streak while today is not practised yet", () => {
    const days = { "2026-09-29": practised, "2026-09-28": practised };
    expect(streak(progress({ days }), NOW, OFFSET)).toBe(2);
  });

  it("ignores days with no practice time", () => {
    const days = { "2026-09-30": day({ fresh: 3 }), "2026-09-29": practised };
    expect(streak(progress({ days }), NOW, OFFSET)).toBe(1);
  });

  it("keeps the streak while today is at 2 min 59 s, and breaks it once that day is yesterday", () => {
    const short = day({ practiceMs: PETAL_MS - 1000 });
    const days = { "2026-09-30": short, "2026-09-29": practised };
    expect(hasPetal(short)).toBe(false);
    expect(streak(progress({ days }), NOW, OFFSET)).toBe(1);
    const missed = { "2026-09-29": short, "2026-09-28": practised };
    expect(streak(progress({ days: missed }), NOW, OFFSET)).toBe(0);
  });

  it("counts a day at exactly 3 minutes", () => {
    const days = { "2026-09-30": day({ practiceMs: 180_000 }) };
    expect(hasPetal(days["2026-09-30"])).toBe(true);
    expect(streak(progress({ days }), NOW, OFFSET)).toBe(1);
  });

  it("counts a day whose two 2-minute sessions add up to 4 minutes", () => {
    const days = { "2026-09-30": day({ practiceMs: 2 * 2 * MIN }) };
    expect(streak(progress({ days }), NOW, OFFSET)).toBe(1);
  });

  it("earns the petal from two 2-minute time events replayed on one day, not from one", () => {
    const time = (at: number) =>
      eventSchema.parse({
        id: nextId(),
        at,
        offsetMin: OFFSET,
        kind: "time",
        ref: "session",
        data: { ms: 2 * MIN },
      });
    const one = replay([time(NOW - 1000)], PLANNER_CONTENT);
    expect(hasPetal(one.days["2026-09-30"])).toBe(false);
    expect(streak(one, NOW, OFFSET)).toBe(0);
    const two = replay([time(NOW - 2000), time(NOW - 1000)], PLANNER_CONTENT);
    expect(two.days["2026-09-30"]?.practiceMs).toBe(4 * MIN);
    expect(hasPetal(two.days["2026-09-30"])).toBe(true);
    expect(streak(two, NOW, OFFSET)).toBe(1);
  });

  it("has no petal on a missing day", () => {
    expect(hasPetal(undefined)).toBe(false);
  });

  it("is zero with no practice", () => {
    expect(streak(progress(), NOW, OFFSET)).toBe(0);
  });

  it("breaks at 4 am local after a missed day", () => {
    const days = { "2026-09-28": practised, "2026-09-27": practised };
    // 03:59 in Tallinn on the 30th is still the 29th: yesterday was practised.
    expect(streak(progress({ days }), Date.UTC(2026, 8, 30, 0, 59), 180)).toBe(2);
    // 04:00 starts the 30th, and the 29th was missed.
    expect(streak(progress({ days }), Date.UTC(2026, 8, 30, 1, 0), 180)).toBe(0);
    // The same instant at UTC is still the 29th.
    expect(streak(progress({ days }), Date.UTC(2026, 8, 30, 1, 0), 0)).toBe(2);
  });
});

describe("runway", () => {
  it("assumes 8 new items a day without recent lessons", () => {
    // 13 live items, none learned.
    expect(runway(PLANNER_CONTENT, progress(), NOW, OFFSET)).toEqual({ left: 13, days: 1 });
  });

  it("averages new items over the last 7 days and skips learned and removed items", () => {
    const cards = { "u01-w0": card(), "u01-gone": card() };
    const days = {
      "2026-09-30": day({ fresh: 1 }),
      "2026-09-24": day({ fresh: 1 }),
      // 7 days ago, outside the window.
      "2026-09-23": day({ fresh: 20 }),
    };
    // 12 left at 2/7 a day.
    expect(runway(PLANNER_CONTENT, progress({ cards, days }), NOW, OFFSET)).toEqual({
      left: 12,
      days: 42,
    });
  });
});

describe("coverage", () => {
  it("counts list words met in learned items only", () => {
    const cards = { "u01-w0": card(), "u01-w5": card(), "u01-gone": card() };
    const wordlists = { a1: ["u01-w0", "u01-w1", "gone"], a2: ["u01-w5", "other"] };
    expect(coverage(PLANNER_CONTENT, progress({ cards }), wordlists)).toEqual({
      a1: 1,
      a1Total: 3,
      a2: 1,
      a2Total: 2,
    });
  });
});

describe("purity", () => {
  it("never mutates its inputs", () => {
    const cards = Object.fromEntries(UNIT1_ITEMS.map((id) => [id, card({ lapses: 6 })]));
    const state = deepFreeze(
      progress({
        cards,
        lessons: { "u01-1": "2026-09-20", "u01-2": "2026-09-21" },
        tags: { "g:case": { accuracy: 0.5, count: 9 } },
        days: { "2026-09-30": day({ practiceMs: MIN, fresh: 2 }) },
        recentAnswerMs: [5_000, 9_000],
      }),
    );
    const content = deepFreeze(structuredClone(PLANNER_CONTENT));
    const wordlists = deepFreeze({ a1: ["u01-w0"], a2: [] });
    expect(() => {
      secPerReview(state);
      dueForecast(content, state, NOW, OFFSET);
      dailyCapacity(state, NOW, OFFSET);
      unitStatus(content, state, 1);
      lessonStatus(content, state, NOW, OFFSET);
      weakest(deepFreeze(tagStats(content, state, NOW, OFFSET)));
      leeches(content, state);
      coverage(content, state, wordlists);
      streak(state, NOW, OFFSET);
      runway(content, state, NOW, OFFSET);
    }).not.toThrow();
  });
});
