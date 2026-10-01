import { describe, expect, it } from "vitest";

import type { Content, Item } from "@/contracts/content";
import { grade, norm } from "@/domain/grading";

import { CONTENT } from "../_learner/content";
import { tileWords } from "./card-model";

function item(id: string, et: string, extra: Partial<Item> = {}): Item {
  return { id, et, en: "x", tags: ["t:test"], words: [], ...extra };
}

const ONE = item("l1-one", "Tere!");
const TWO = item("l1-two", "Ma olen.");
const FIVE = item("l1-five", "Mina olen see mees siin.");

function content(items: Item[]): Content {
  return {
    units: [
      {
        unit: 1,
        title: "U",
        goal: "G",
        lessons: [{ id: "l1", title: "L", situation: "S", grammar: "<p>g</p>", items, shadow: [] }],
      },
    ],
    tags: {},
  };
}

const LESSON = content([
  ONE,
  TWO,
  FIVE,
  item("l1-a", "Kas sa räägid inglise keelt?"),
  item("l1-b", "Tere, ma olen Mari."),
  item("l1-c", "Aitäh, head aega!"),
  item("l1-gone", "Kadunud sõna", { removed: true }),
]);

// The bank minus one copy of each answer word: what the lesson added.
function extras(bank: string[], answer: Item): string[] {
  const rest = [...bank];
  for (const word of answer.et.split(/\s+/)) rest.splice(rest.indexOf(word), 1);
  return rest;
}

const answerKeys = (answer: Item) => new Set(answer.et.split(/\s+/).map(norm));
const lessonWords = new Set(
  [
    "Kas sa räägid inglise keelt?",
    "Tere, ma olen Mari.",
    "Aitäh, head aega!",
    ...[TWO, FIVE, ONE].map((i) => i.et),
  ].flatMap((et) => et.split(/\s+/)),
);

describe("tileWords", () => {
  it("gives a one-word answer three wrong tiles from the same lesson", () => {
    const bank = tileWords(ONE, LESSON);
    const wrong = extras(bank, ONE);
    expect(bank).toContain("Tere!");
    expect(wrong).toHaveLength(3);
    for (const word of wrong) expect(lessonWords.has(word)).toBe(true);
  });

  it("gives a two-word answer two or three wrong tiles that never also fit the answer", () => {
    const bank = tileWords(TWO, LESSON);
    const wrong = extras(bank, TWO);
    expect(wrong.length).toBeGreaterThanOrEqual(2);
    expect(wrong.length).toBeLessThanOrEqual(3);
    // "ma" and "olen" also occur in "Tere, ma olen Mari." and must be left out whatever the case.
    for (const word of wrong) expect(answerKeys(TWO).has(norm(word))).toBe(false);
  });

  it("gives a five-word answer two or three wrong tiles and keeps its words out of order", () => {
    const bank = tileWords(FIVE, LESSON);
    const wrong = extras(bank, FIVE);
    expect(wrong.length).toBeGreaterThanOrEqual(2);
    expect(wrong.length).toBeLessThanOrEqual(3);
    for (const word of wrong) expect(answerKeys(FIVE).has(norm(word))).toBe(false);
    const own = bank.filter((word) => answerKeys(FIVE).has(norm(word)));
    expect(own.join(" ")).not.toBe(FIVE.et);
  });

  it("holds every word of the answer, as often as the answer has it, next to the wrong tiles", () => {
    const twice = item("l1-twice", "Tere, tere, ma olen siin.");
    const lesson = content([twice, ...LESSON.units[0]!.lessons[0]!.items]);
    for (const [answer, inLesson] of [[FIVE, LESSON] as const, [twice, lesson] as const]) {
      const bank = tileWords(answer, inLesson);
      const words = answer.et.split(/\s+/);
      for (const word of new Set(words)) {
        const times = words.filter((w) => w === word).length;
        expect(bank.filter((w) => w === word).length).toBeGreaterThanOrEqual(times);
      }
      expect(bank.length).toBeGreaterThan(words.length);
    }
  });

  it("shows the same bank for the same item every time", () => {
    expect(tileWords(FIVE, LESSON)).toEqual(tileWords(FIVE, LESSON));
  });

  it("never takes a word from a removed phrase or two tiles that are the same word", () => {
    const lesson = content([
      ONE,
      item("l1-a", "Aitäh, aitäh!"),
      item("l1-gone", "Kadunud", { removed: true }),
    ]);
    expect(extras(tileWords(ONE, lesson), ONE)).toEqual(["Aitäh,"]);
  });

  it("leaves out a word that is only a typo away from a word of the answer", () => {
    // 20 letters, so two edits of slack: "Ma oled teie õpetaja" or "Sa olen …" would pass as right.
    const teacher = item("l1-teacher", "Ma olen teie õpetaja.");
    const lesson = content([teacher, item("l1-a", "Sa oled"), item("l1-b", "on Aitäh")]);
    expect(extras(tileWords(teacher, lesson), teacher)).toEqual(["Aitäh"]);
  });

  it("leaves out a word that would build an accepted other answer, or be a typo away from one", () => {
    const name = item("l1-name", "Mis sinu nimi on?", { alt: ["Mis su nimi on?"] });
    const lesson = content([name, item("l1-a", "Sa su"), item("l1-b", "Aitäh")]);
    expect(extras(tileWords(name, lesson), name)).toEqual(["Aitäh"]);
  });

  it("adds fewer wrong tiles when the lesson has too few other words", () => {
    const small = content([ONE, item("l1-a", "Tere, tere"), item("l1-b", "Aitäh")]);
    expect(extras(tileWords(ONE, small), ONE)).toEqual(["Aitäh"]);
  });

  it("adds no wrong tiles for an item outside the content", () => {
    const stray = item("elsewhere", "Ma ei saa aru.");
    expect(tileWords(stray, LESSON).toSorted()).toEqual(["Ma", "ei", "saa", "aru."].toSorted());
  });
});

// Every sentence the bank allows with one wrong tile in it: in place of a word, or added.
function buildsWith(wrong: string, words: string[]): string[] {
  return [
    ...words.map((_, i) => words.with(i, wrong)),
    ...Array.from({ length: words.length + 1 }, (_, i) => words.toSpliced(i, 0, wrong)),
  ].map((built) => built.join(" "));
}

describe("tileWords over the real content", () => {
  const lessons = CONTENT.units.flatMap((unit) => unit.lessons);
  const live = lessons.flatMap((lesson) => lesson.items.filter((i) => !i.removed));

  it("never offers a wrong tile that grades as right or almost in any phrase", () => {
    const passing: string[] = [];
    for (const answer of live) {
      const words = answer.et.split(/\s+/);
      for (const wrong of extras(tileWords(answer), answer)) {
        for (const built of buildsWith(wrong, words)) {
          if (grade(built, answer, "tiles") !== "wrong") passing.push(`${answer.id}: ${built}`);
        }
      }
    }
    expect(live.length).toBeGreaterThan(0);
    expect(passing).toEqual([]);
  });
});
