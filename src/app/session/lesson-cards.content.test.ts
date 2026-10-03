import { describe, expect, it } from "vitest";

import { lessonCards, type LessonScreen } from "@/components/exercise/lesson-cards";

import { CONTENT } from "../_learner/content";

type Note = Extract<LessonScreen, { kind: "note" }>;

const lessons = CONTENT.units.flatMap((unit) => unit.lessons);
const part = (screens: LessonScreen[], which: Note["part"]) =>
  screens.filter((s): s is Note => s.kind === "note" && s.part === which);
const tables = (html: string) => html.match(/<table>/g)?.length ?? 0;

describe("lessonCards over the content", () => {
  it("covers every lesson", () => {
    expect(lessons.length).toBeGreaterThan(0);
  });

  it("holds the whole grammar note in the grammar cards, nothing dropped or doubled", () => {
    for (const lesson of lessons) {
      const html = part(lessonCards(lesson), "grammar")
        .map((c) => c.html)
        .join("");
      expect(html, lesson.id).toBe(lesson.grammar);
    }
  });

  it("holds the whole sound note in the sound cards", () => {
    for (const lesson of lessons) {
      const html = part(lessonCards(lesson), "sound")
        .map((c) => c.html)
        .join("");
      expect(html, lesson.id).toBe(lesson.sound?.note ?? "");
    }
  });

  it("gives every lesson 3 to 8 grammar cards", () => {
    for (const lesson of lessons) {
      const count = part(lessonCards(lesson), "grammar").length;
      expect(count, lesson.id).toBeGreaterThanOrEqual(3);
      expect(count, lesson.id).toBeLessThanOrEqual(8);
    }
  });

  it("puts no more than one table on a card", () => {
    for (const lesson of lessons) {
      for (const card of lessonCards(lesson)) {
        if (card.kind === "note") expect(tables(card.html), lesson.id).toBeLessThanOrEqual(1);
      }
    }
  });
});
