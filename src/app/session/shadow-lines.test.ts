import { describe, expect, it } from "vitest";

import type { Content, Lesson } from "@/contracts/content";
import { newSession, type Session } from "@/domain/planner";

import { shadowLines } from "./shadow-lines";

const lesson = (id: string, shadow: string[], items: string[]): Lesson => ({
  id,
  title: id,
  situation: "s",
  grammar: "<p>g</p>",
  items: items.map((et) => ({ id: `${id}-${et}`, et, en: et, tags: ["t:x"], words: [et] })),
  shadow,
});

const CONTENT: Content = {
  tags: {},
  units: [
    {
      unit: 1,
      title: "u",
      goal: "g",
      lessons: [lesson("a", ["A1", "A2", "A3"], ["Tere"]), lesson("b", ["B1"], ["Aitäh"])],
    },
  ],
};
const AUDIO = { A1: "/a1.m4a", A2: "/a2.m4a", B1: "/b1.m4a", Tere: "/tere.m4a" };

function session(patch: Partial<Session>): Session {
  return { ...newSession(0, { kind: "lesson" }), ...patch };
}

describe("shadowLines", () => {
  it("takes up to two shadow lines from the lessons of the session, in order", () => {
    const lines = shadowLines(CONTENT, session({ lessons: ["a", "b"] }), AUDIO);
    expect(lines).toEqual([
      { et: "A1", audioSrc: "/a1.m4a" },
      { et: "A2", audioSrc: "/a2.m4a" },
    ]);
  });

  it("falls back to one item seen this session when no lesson was introduced", () => {
    const lines = shadowLines(CONTENT, session({ seen: new Set(["a-Tere"]) }), AUDIO);
    expect(lines).toEqual([{ et: "Tere", audioSrc: "/tere.m4a" }]);
  });

  it("gives nothing when the session had neither", () => {
    expect(shadowLines(CONTENT, session({}), AUDIO)).toEqual([]);
  });

  it("drops a line that has no audio", () => {
    const lines = shadowLines(CONTENT, session({ lessons: ["a"] }), { A2: "/a2.m4a" });
    expect(lines).toEqual([{ et: "A2", audioSrc: "/a2.m4a" }]);
  });
});
