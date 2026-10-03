import { describe, expect, it } from "vitest";

import type { Content, Lesson } from "@/contracts/content";
import type { ProgressEvent } from "@/contracts/events";
import { newSession } from "@/domain/planner";

import { canNowSay } from "./can-now-say";

const lesson = (id: string, items: { id: string; removed?: true }[]): Lesson => ({
  id,
  title: id,
  situation: "s",
  grammar: "<p>g</p>",
  items: items.map(({ id: itemId, removed }) => ({
    id: itemId,
    et: itemId,
    en: itemId,
    tags: ["t:x"],
    words: [itemId],
    ...(removed ? { removed } : {}),
  })),
  shadow: [],
});

const CONTENT: Content = {
  tags: {},
  units: [
    {
      unit: 1,
      title: "u",
      goal: "g",
      lessons: [
        lesson("a", [{ id: "a1" }, { id: "a2" }, { id: "a3", removed: true }, { id: "a4" }]),
        lesson("b", [{ id: "b1" }]),
      ],
    },
  ],
};

const answer = (ref: string, result: "ok" | "almost" | "wrong"): ProgressEvent => ({
  id: `e-${ref}-${result}`,
  at: 0,
  offsetMin: 0,
  kind: "answer",
  ref,
  data: { mode: "tiles", result, rating: 3, ms: 1000 },
});

const session = (lessons: string[]) => ({ ...newSession(0, { kind: "lesson" }), lessons });

describe("what the learner can now say", () => {
  it("lists the phrases answered right, a typo included, in lesson order", () => {
    const events = [answer("a4", "ok"), answer("a1", "almost"), answer("a2", "wrong")];
    const [first, ...rest] = canNowSay(CONTENT, session(["a"]), events);
    expect(first?.items.map((i) => i.id)).toEqual(["a1", "a4"]);
    expect(rest).toEqual([]);
  });

  it("counts a phrase answered wrong once and right later", () => {
    const events = [answer("a2", "wrong"), answer("a2", "ok")];
    expect(canNowSay(CONTENT, session(["a"]), events)[0]?.items.map((i) => i.id)).toEqual(["a2"]);
  });

  it("leaves out a lesson whose cards were all wrong or never reached", () => {
    const events = [answer("a1", "wrong"), answer("a2", "wrong")];
    expect(canNowSay(CONTENT, session(["a", "b"]), events)).toEqual([]);
  });

  it("gives nothing for a session without a new lesson", () => {
    expect(canNowSay(CONTENT, session([]), [answer("a1", "ok")])).toEqual([]);
  });

  it("follows the order the lessons were introduced in", () => {
    const events = [answer("a1", "ok"), answer("b1", "ok")];
    expect(canNowSay(CONTENT, session(["b", "a"]), events).map((e) => e.lesson.id)).toEqual([
      "b",
      "a",
    ]);
  });

  it("ignores answers to phrases of lessons not introduced in this session", () => {
    expect(canNowSay(CONTENT, session(["b"]), [answer("a1", "ok")])).toEqual([]);
  });
});
