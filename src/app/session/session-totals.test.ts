import { describe, expect, it } from "vitest";

import type { Content } from "@/contracts/content";
import type { ProgressEvent } from "@/contracts/events";

import { sessionTotals } from "./session-totals";

const item = (id: string, removed?: true) => ({
  id,
  et: id,
  en: id,
  tags: ["t:x"],
  words: [],
  ...(removed ? { removed } : {}),
});
const lesson = (id: string, items: ReturnType<typeof item>[]) => ({
  id,
  title: id,
  situation: "s",
  grammar: "g",
  items,
  shadow: [],
});
const content: Content = {
  tags: {},
  units: [
    {
      unit: 1,
      title: "u",
      goal: "g",
      lessons: [
        lesson("l1", [item("a"), item("b"), item("gone", true)]),
        lesson("l2", [item("c")]),
      ],
    },
  ],
};

const base = { id: "e", at: 0, offsetMin: 0 };
const time = (ms: number): ProgressEvent => ({
  ...base,
  kind: "time",
  ref: "session",
  data: { ms },
});
const answer = (): ProgressEvent => ({
  ...base,
  kind: "answer",
  ref: "a",
  data: { mode: "tiles", result: "ok", rating: 3, ms: 1000, answer: "a" },
});

describe("sessionTotals", () => {
  it("sums time into rounded minutes and counts answers", () => {
    const events = [time(100_000), answer(), time(80_000), answer(), answer()];
    expect(sessionTotals(content, events, [])).toEqual({ minutes: 3, reviews: 3, newPhrases: 0 });
  });

  it("counts the live items of the lessons introduced this session only", () => {
    expect(sessionTotals(content, [], ["l1"]).newPhrases).toBe(2);
    expect(sessionTotals(content, [], ["l1", "l2"]).newPhrases).toBe(3);
  });

  it("shows at least one minute for a short session and zero for none", () => {
    expect(sessionTotals(content, [time(10_000)], []).minutes).toBe(1);
    expect(sessionTotals(content, [answer()], []).minutes).toBe(0);
  });
});
