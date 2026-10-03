import { describe, expect, it, vi } from "vitest";

import type * as GeneratedContent from "@/generated/content";
import { audio, content } from "@/generated/content";

import { itemsFor } from "./content-items";

const unit = content.units.find((u) => u.lessons.length > 1) ?? content.units[0];
const lesson = unit.lessons[1];
const item = lesson.items[0];

vi.mock("@/generated/content", async (importOriginal) => {
  const real = await importOriginal<typeof GeneratedContent>();
  // One real item has no clip, whatever the build produced.
  const silent = real.content.units[0].lessons[0].items[0].et;
  const { [silent]: _dropped, ...rest } = real.audio as Record<string, string>;
  return { ...real, audio: rest };
});

describe("itemsFor", () => {
  it("returns text, unit, lesson and 1-based lesson position of a known item", () => {
    const info = itemsFor([item.id]).get(item.id);
    expect(info).toMatchObject({
      et: item.et,
      en: item.en,
      unit: unit.unit,
      lessonId: lesson.id,
      lessonTitle: lesson.title,
      lessonPosition: 2,
    });
    const clip = (audio as Record<string, string>)[item.et];
    expect(clip).toMatch(/^\/audio\/.+\.m4a$/);
    expect(info?.audio).toBe(clip);
  });

  it("gives audio null for a known item without a clip", () => {
    const silent = content.units[0].lessons[0].items[0];
    const info = itemsFor([silent.id]).get(silent.id);
    expect(info?.lessonPosition).toBe(1);
    expect(info?.audio).toBeNull();
  });

  it("leaves out unknown ids", () => {
    const found = itemsFor([item.id, "c99-9-99"]);
    expect(found.has("c99-9-99")).toBe(false);
    expect(found.has(item.id)).toBe(true);
  });

  it("returns nothing for no ids", () => {
    expect(itemsFor([]).size).toBe(0);
  });
});
