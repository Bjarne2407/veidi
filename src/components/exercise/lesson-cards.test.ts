import { describe, expect, it } from "vitest";

import { CARDS_LESSON_FIXTURE, LESSON_FIXTURE, lessonWithItems } from "./__fixtures__/lesson";
import { lessonCards, type LessonScreen } from "./lesson-cards";

type Note = Extract<LessonScreen, { kind: "note" }>;

const notes = (screens: LessonScreen[], part: Note["part"]) =>
  screens.filter((s): s is Note => s.kind === "note" && s.part === part);

describe("lessonCards", () => {
  it("gives the cards fixture 3 grammar cards, 2 sound cards and the phrases", () => {
    const screens = lessonCards(CARDS_LESSON_FIXTURE);
    expect(notes(screens, "grammar")).toHaveLength(3);
    expect(notes(screens, "sound")).toHaveLength(2);
    expect(screens).toHaveLength(6);
    expect(screens.at(-1)).toEqual({ kind: "phrases", items: CARDS_LESSON_FIXTURE.items });
  });

  it("puts the table on the second card with its paragraph and nowhere else", () => {
    const grammar = notes(lessonCards(CARDS_LESSON_FIXTURE), "grammar");
    expect(grammar.map((c) => c.html.includes("<table>"))).toEqual([false, true, false]);
    expect(grammar[1]?.html.startsWith("<p>Four vowels are new:</p><table>")).toBe(true);
  });

  it("puts the pair on the last sound card only", () => {
    const sound = notes(lessonCards(CARDS_LESSON_FIXTURE), "sound");
    expect(sound[0]).not.toHaveProperty("pairs");
    expect(sound[1]?.pairs).toEqual(CARDS_LESSON_FIXTURE.sound?.pairs);
    expect(notes(lessonCards(CARDS_LESSON_FIXTURE), "grammar").some((c) => c.pairs)).toBe(false);
  });

  it("has 4 screens without a sound note", () => {
    const { sound: _sound, ...rest } = CARDS_LESSON_FIXTURE;
    expect(lessonCards(rest)).toHaveLength(4);
  });

  it("gives a sound note without pairs its cards and no pair list", () => {
    const note = CARDS_LESSON_FIXTURE.sound?.note ?? "";
    for (const sound of [{ note }, { note, pairs: [] }]) {
      const cards = notes(lessonCards({ ...CARDS_LESSON_FIXTURE, sound }), "sound");
      expect(cards).toHaveLength(2);
      expect(cards.some((c) => "pairs" in c)).toBe(false);
    }
  });

  it("keeps a note with anything outside a paragraph or table as one card", () => {
    const grammar = notes(lessonCards(LESSON_FIXTURE), "grammar");
    expect(grammar).toHaveLength(1);
    expect(grammar[0]?.html).toBe(LESSON_FIXTURE.grammar);
  });

  it("keeps a sound note with text outside a paragraph as one card with the pairs", () => {
    const note = "<p>One.</p>loose text<p>Two.</p>";
    const sound = notes(
      lessonCards({ ...CARDS_LESSON_FIXTURE, sound: { ...CARDS_LESSON_FIXTURE.sound, note } }),
      "sound",
    );
    expect(sound).toHaveLength(1);
    expect(sound[0]?.html).toBe(note);
    expect(sound[0]?.pairs).toEqual(CARDS_LESSON_FIXTURE.sound?.pairs);
  });

  it("keeps a second table on the card of the block before it", () => {
    const grammar =
      "<p>A</p><table><tr><td>x</td></tr></table><table><tr><td>y</td></tr></table><p>B</p>";
    const cards = notes(lessonCards({ ...LESSON_FIXTURE, grammar }), "grammar");
    expect(cards.map((c) => c.html)).toEqual([
      "<p>A</p><table><tr><td>x</td></tr></table><table><tr><td>y</td></tr></table>",
      "<p>B</p>",
    ]);
  });

  it("ends with the first group of an 11-phrase lesson, 4 phrases", () => {
    const lesson = lessonWithItems(11);
    const last = lessonCards(lesson).at(-1);
    expect(last).toEqual({ kind: "phrases", items: lesson.items.slice(0, 4) });
  });

  it("leaves a removed phrase out of the phrases screen", () => {
    const [first, ...rest] = CARDS_LESSON_FIXTURE.items;
    const lesson = {
      ...CARDS_LESSON_FIXTURE,
      items: [{ ...first!, removed: true as const }, ...rest],
    };
    expect(lessonCards(lesson).at(-1)).toEqual({ kind: "phrases", items: rest });
  });

  it("has no phrases screen when the lesson has no live items", () => {
    const screens = lessonCards({ ...CARDS_LESSON_FIXTURE, items: [] });
    expect(screens).toHaveLength(5);
    expect(screens.some((s) => s.kind === "phrases")).toBe(false);
  });
});
