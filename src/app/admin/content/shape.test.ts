import { describe, expect, it } from "vitest";

import { kindRows, modeRows, parseRange, percent, phraseRows } from "./shape";

describe("phraseRows", () => {
  it("rounds the rate, labels the lesson and leaves the text out for an item that left", () => {
    const rows = phraseRows(
      [
        { itemId: "a", attempts: 3 * 3, wrong: 2, openReports: 0 },
        { itemId: "gone", attempts: 5, wrong: 5, openReports: 0 },
      ],
      new Map([["a", { et: "Tere", en: "Hello", unit: 2, lessonPosition: 3 }]]),
    );
    expect(rows.map((r) => [r.et, r.en, r.lesson, r.rate])).toEqual([
      ["Tere", "Hello", "2.3", 22],
      [null, null, null, 100],
    ]);
  });

  it("returns 0 for a zero whole", () => {
    expect(percent(0, 0)).toBe(0);
  });
});

describe("parseRange", () => {
  it("reads all and falls back to 30 days for anything else", () => {
    expect(parseRange("all")).toBe("all");
    expect(parseRange("30d")).toBe("30d");
    expect(parseRange("week")).toBe("30d");
    expect(parseRange(["all", "all"])).toBe("30d");
    expect(parseRange(undefined)).toBe("30d");
  });
});

describe("modeRows", () => {
  it("orders Dictation, Typing, Gap, Word tiles and rounds the share", () => {
    const rows = modeRows([
      { mode: "tiles", answers: 30, wrong: 3, wrongShare: 0.1 },
      { mode: "produce", answers: 27, wrong: 9, wrongShare: 1 / 3 },
      { mode: "cloze", answers: 8, wrong: 1, wrongShare: 0.125 },
      { mode: "dictate", answers: 4, wrong: 4, wrongShare: 1 },
    ]);
    expect(rows.map((r) => [r.label, r.value, r.answers, r.share])).toEqual([
      ["Dictation", "100%", 4, 1],
      ["Typing", "33%", 27, 1 / 3],
      ["Gap", "13%", 8, 0.125],
      ["Word tiles", "10%", 30, 0.1],
    ]);
  });

  it("shows a dash and an empty bar for a mode without answers", () => {
    const rows = modeRows([
      { mode: "tiles", answers: 0, wrong: 0, wrongShare: null },
      { mode: "produce", answers: 5, wrong: 0, wrongShare: 0 },
      { mode: "cloze", answers: 0, wrong: 0, wrongShare: null },
      { mode: "dictate", answers: 0, wrong: 0, wrongShare: null },
    ]);
    expect(rows.map((r) => [r.value, r.share])).toEqual([
      ["–", 0],
      ["0%", 0],
      ["–", 0],
      ["–", 0],
    ]);
  });
});

describe("kindRows", () => {
  it("lists most first with bars as a share of the largest", () => {
    const rows = kindRows([
      { category: "estonian", reports: 2 },
      { category: "translation", reports: 8 },
      { category: "audio", reports: 4 },
      { category: "bug", reports: 1 },
      { category: "other", reports: 0 },
    ]);
    expect(rows.map((r) => [r.label, r.reports, r.share])).toEqual([
      ["Translation is wrong", 8, 1],
      ["Audio sounds wrong", 4, 0.5],
      ["Estonian is wrong", 2, 0.25],
      ["App bug", 1, 0.125],
      ["Other", 0, 0],
    ]);
  });

  it("keeps the report sheet's order on a tie and lists all five at 0 without dividing by zero", () => {
    const rows = kindRows([
      { category: "other", reports: 3 },
      { category: "bug", reports: 3 },
      { category: "audio", reports: 0 },
      { category: "translation", reports: 0 },
      { category: "estonian", reports: 0 },
    ]);
    expect(rows.map((r) => r.category)).toEqual([
      "bug",
      "other",
      "estonian",
      "translation",
      "audio",
    ]);
    const none = kindRows([]);
    expect(none).toHaveLength(5);
    expect(none.every((r) => r.reports === 0 && r.share === 0)).toBe(true);
  });
});
