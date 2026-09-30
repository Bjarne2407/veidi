import { describe, expect, it } from "vitest";

import type { Content, Item } from "@/contracts/content";
import { grade, norm } from "@/domain/grading";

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

  it("grades the answer's own tiles as right with the wrong tiles left in the bank", () => {
    const bank = tileWords(FIVE, LESSON);
    const built = FIVE.et.split(/\s+/).filter((word) => bank.includes(word));
    expect(bank.length).toBeGreaterThan(built.length);
    expect(grade(built.join(" "), FIVE, "tiles")).toBe("ok");
  });

  it("shows the same bank for the same item every time", () => {
    expect(tileWords(FIVE, LESSON)).toEqual(tileWords(FIVE, LESSON));
  });

  it("never takes a word from a removed phrase or two tiles that are the same word", () => {
    for (const answer of [ONE, TWO, FIVE]) {
      const wrong = extras(tileWords(answer, LESSON), answer);
      expect(wrong).not.toContain("Kadunud");
      expect(wrong).not.toContain("sõna");
      expect(new Set(wrong.map(norm)).size).toBe(wrong.length);
    }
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
