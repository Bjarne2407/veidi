import { describe, expect, it } from "vitest";

import { PENGUIN_WORDS } from "@/components/kit/penguin-words";
import type { Content } from "@/contracts/content";
import { emptyState } from "@/domain/reducer";

import { homePenguinWords } from "./penguin-talk";

const item = (n: number, removed = false, et = `et${n}`) => ({
  et,
  en: `en${n}`,
  ...(removed ? { removed: true } : {}),
});

function contentOf(items: ReturnType<typeof item>[]): Content {
  return {
    units: [{ unit: 1, lessons: [{ id: "l1", items }] }],
  } as unknown as Content;
}

const startedL1 = { ...emptyState(), lessons: { l1: "2026-09-29" } };

describe("homePenguinWords", () => {
  it("keeps the last 10 started phrases, in order", () => {
    const content = contentOf(Array.from({ length: 13 }, (_, i) => item(i + 1)));
    const words = homePenguinWords(content, startedL1);
    expect(words.map((w) => w.et)).toEqual(Array.from({ length: 10 }, (_, i) => `et${i + 4}`));
  });

  it("skips removed phrases", () => {
    const content = contentOf([item(1), item(2, true), item(3)]);
    expect(homePenguinWords(content, startedL1).map((w) => w.et)).toEqual(["et1", "et3"]);
  });

  it("returns only phrases of at most 20 characters, in order", () => {
    const twenty = "a".repeat(20);
    const twentyOne = "b".repeat(21);
    const content = contentOf([
      item(1, false, "Tere!"),
      item(2, false, twentyOne),
      item(3, false, twenty),
      item(4, false, "Kuidas sul läheb, mu hea sõber?"),
    ]);
    expect(homePenguinWords(content, startedL1).map((w) => w.et)).toEqual(["Tere!", twenty]);
  });

  it("falls back to the default words when every started phrase is long", () => {
    const content = contentOf([
      item(1, false, "c".repeat(21)),
      item(2, false, "Kuidas sul läheb, mu hea sõber?"),
    ]);
    const words = homePenguinWords(content, startedL1);
    expect(words).toBe(PENGUIN_WORDS);
    expect(words.length).toBeGreaterThan(0);
  });

  it("filters before it slices: the latest 10 short phrases survive trailing long ones", () => {
    // Slicing first would keep only the 10 long phrases, filter them all out and fall back.
    const short = Array.from({ length: 12 }, (_, i) => item(i + 1));
    const long = Array.from({ length: 10 }, (_, i) =>
      item(i + 100, false, `long phrase number ${i + 100}`),
    );
    const words = homePenguinWords(contentOf([...short, ...long]), startedL1);
    expect(words.map((w) => w.et)).toEqual(Array.from({ length: 10 }, (_, i) => `et${i + 3}`));
  });
});
