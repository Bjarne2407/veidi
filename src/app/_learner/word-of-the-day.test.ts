import { describe, expect, it } from "vitest";

import type { Content } from "@/contracts/content";
import { emptyState } from "@/domain/reducer";

import { wordOfTheDay } from "./word-of-the-day";

const item = (id: string, removed?: true) => ({
  id,
  et: `et-${id}`,
  en: `en-${id}`,
  tags: ["t:x"],
  words: [],
  ...(removed ? { removed } : {}),
});
const lesson = (id: string, ids: string[], gone: string[] = []) => ({
  id,
  title: id,
  situation: "s",
  grammar: "g",
  items: [...ids.map((i) => item(i)), ...gone.map((i) => item(i, true))],
  shadow: [],
});
const content: Content = {
  tags: {},
  units: [
    { unit: 1, title: "u1", goal: "g", lessons: [lesson("l1", ["a", "b", "c"], ["gone"])] },
    { unit: 2, title: "u2", goal: "g", lessons: [lesson("l2", ["x", "y"])] },
  ],
};
const started = (...ids: string[]) => ({
  ...emptyState(),
  lessons: Object.fromEntries(ids.map((id) => [id, "2026-09-29"])),
});

const DAY_MS = 86_400_000;
const NOON = Date.UTC(2026, 8, 30, 12, 0, 0);
const audio = { "et-a": "/audio/a.mp3" };

describe("wordOfTheDay", () => {
  it("is undefined until a unit is started", () => {
    expect(wordOfTheDay(content, emptyState(), audio, NOON, 0)).toBeUndefined();
  });

  it("stays the same from 4 am to 3:59 am the next morning, then moves on", () => {
    const state = started("l1");
    const morning = wordOfTheDay(content, state, audio, Date.UTC(2026, 8, 30, 4, 0), 0);
    const late = wordOfTheDay(content, state, audio, Date.UTC(2026, 9, 1, 3, 59), 0);
    const after = wordOfTheDay(content, state, audio, Date.UTC(2026, 9, 1, 4, 0), 0);
    expect(late).toEqual(morning);
    expect(after).not.toEqual(morning);
  });

  it("changes the next day", () => {
    const state = started("l1");
    const today = wordOfTheDay(content, state, audio, NOON, 0);
    const tomorrow = wordOfTheDay(content, state, audio, NOON + DAY_MS, 0);
    expect(tomorrow?.et).not.toBe(today?.et);
  });

  it("draws only from started lessons and never from removed phrases", () => {
    const state = started("l1");
    for (let d = 0; d < 20; d++) {
      const word = wordOfTheDay(content, state, audio, NOON + d * DAY_MS, 0);
      expect(["et-a", "et-b", "et-c"]).toContain(word?.et);
      expect(word?.unit).toBe(1);
    }
  });

  it("adds the audio when the phrase has a recording", () => {
    const state = started("l1", "l2");
    const words = Array.from({ length: 5 }, (_, d) =>
      wordOfTheDay(content, state, audio, NOON + d * DAY_MS, 0),
    );
    const withAudio = words.find((w) => w?.et === "et-a");
    expect(withAudio?.audioSrc).toBe("/audio/a.mp3");
    expect(words.find((w) => w?.et === "et-x")).not.toHaveProperty("audioSrc");
  });
});
