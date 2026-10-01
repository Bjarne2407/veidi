import { describe, expect, it } from "vitest";

import type { Content } from "@/contracts/content";
import { emptyState } from "@/domain/reducer";

import { homePenguinWords } from "./penguin-talk";

const item = (n: number, removed = false) => ({
  et: `et${n}`,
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
});
