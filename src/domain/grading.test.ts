import { describe, expect, it } from "vitest";

import type { Item } from "@/contracts/content";
import { type AnswerMode, type AnswerResult, RATING } from "@/contracts/events";
import type { CardState } from "@/contracts/progress";
import { answersFor, grade, msPerChar, norm, ratingFor, SCORE } from "@/domain/grading";

const item = (fields: Partial<Item> & Pick<Item, "et">): Item => ({
  id: "u01-test",
  en: "test",
  tags: ["g:test"],
  words: [],
  ...fields,
});

const COFFEE = item({ et: "Ma joon kohvi.", cloze: "kohvi" });

describe("norm", () => {
  it("lowercases, turns punctuation into spaces and collapses whitespace", () => {
    expect(norm("  Tere,   „Anna“!  (Ma-olen) ")).toBe("tere anna ma olen");
  });

  it("composes decomposed letters, so o + combining tilde is õ", () => {
    expect(norm("Õhtul")).toBe("õhtul");
  });
});

describe("grade in full-sentence modes", () => {
  it.each<[string, string, string, AnswerResult]>([
    ["exact", "Tere hommikust!", "Tere hommikust!", "ok"],
    ["ignores case and punctuation", "Tere hommikust!", "tere, HOMMIKUST", "ok"],
    ["12+ chars: one typo is almost", "Tere hommikust!", "tere hommikst", "almost"],
    ["12+ chars: two typos are almost", "Tere hommikust!", "tre hommikst", "almost"],
    ["12+ chars: three typos are wrong", "Tere hommikust!", "tr hommikst", "wrong"],
    ["exactly 12 chars: two typos are almost", "Ma olen Anna", "ma olen an", "almost"],
    ["11 chars: two typos are wrong", "Ma olen Ott", "ma olen o", "wrong"],
    ["4–11 chars: one typo is almost", "Aitäh!", "aitah", "almost"],
    ["4–11 chars: two typos are wrong", "Aitäh!", "atah", "wrong"],
    ["exactly 4 chars: one typo is almost", "Kohv", "kohvi", "almost"],
    ["under 4 chars: no slack", "Jah", "jaa", "wrong"],
    ["an empty answer is wrong", "Jah", "", "wrong"],
    ["punctuation only is wrong", "Jah", " ?! ", "wrong"],
    ["a decomposed õ in the answer matches", "Tere õhtust!", "tere õhtust", "ok"],
    ["a decomposed õ in the target matches", "Tere õhtust!", "tere õhtust", "ok"],
  ])("%s", (_, et, answer, expected) => {
    expect(grade(answer, item({ et }), "produce")).toBe(expected);
  });

  it("grades tiles and dictation like produce", () => {
    for (const mode of ["tiles", "dictate"] satisfies AnswerMode[]) {
      expect(grade("aitah", item({ et: "Aitäh!" }), mode)).toBe("almost");
    }
  });

  it("gives strict items no slack", () => {
    const strict = item({ et: "Ta on kodus.", strict: true });
    expect(grade("te on kodus", strict, "produce")).toBe("wrong");
    expect(grade("Ta on kodus", strict, "produce")).toBe("ok");
  });

  it("accepts an alternative and measures slack against the closest answer", () => {
    const cat = item({ et: "Mul on kass.", alt: ["Mul on üks kass."] });
    expect(grade("mul on üks kass", cat, "produce")).toBe("ok");
    // 1 edit from the 15-char alternative, 4 from the 11-char main answer.
    expect(grade("mul on uks kass", cat, "produce")).toBe("almost");
    // 1 edit from the main answer, farther from the alternative.
    expect(grade("mul on kas", cat, "produce")).toBe("almost");
  });
});

describe("grade in cloze", () => {
  it.each<[string, Item, string, AnswerResult]>([
    ["the gap word is ok", COFFEE, "Kohvi!", "ok"],
    ["kohv for kohvi is wrong: one letter is the point", COFFEE, "kohv", "wrong"],
    ["the full sentence is wrong", COFFEE, "ma joon kohvi", "wrong"],
    ["7 letters: no slack", item({ et: "Ta tuleb koolist.", cloze: "koolist" }), "koolis", "wrong"],
    [
      "8 letters: one typo is almost",
      item({ et: "Ma ärkan hommikul.", cloze: "hommikul" }),
      "hommikl",
      "almost",
    ],
    [
      "12 letters: still only one typo",
      item({ et: "Me oleme raamatukogus.", cloze: "raamatukogus" }),
      "raamatukogs",
      "almost",
    ],
    [
      "12 letters: two typos are wrong",
      item({ et: "Me oleme raamatukogus.", cloze: "raamatukogus" }),
      "raamatukgs",
      "wrong",
    ],
    [
      "strict beats the 8-letter slack",
      item({ et: "Ma ärkan hommikul.", cloze: "hommikul", strict: true }),
      "hommikl",
      "wrong",
    ],
    [
      "the gap word of an alternative sentence is ok",
      item({ et: "Ma joon kohvi.", cloze: "kohvi", alt: ["Ma joon teed."] }),
      "teed",
      "ok",
    ],
  ])("%s", (_, gapItem, answer, expected) => {
    expect(grade(answer, gapItem, "cloze")).toBe(expected);
  });
});

describe("answersFor", () => {
  it("is the sentence and its alternatives outside cloze", () => {
    const withAlt = item({ et: "Mul on kass.", alt: ["Mul on üks kass."], cloze: "kass" });
    for (const mode of ["produce", "tiles", "dictate"] satisfies AnswerMode[]) {
      expect(answersFor(withAlt, mode)).toEqual(["Mul on kass.", "Mul on üks kass."]);
    }
    expect(answersFor(item({ et: "Jah" }), "produce")).toEqual(["Jah"]);
  });

  it("takes the word at the gap's position from an alternative", () => {
    const tea = item({ et: "Ma joon kohvi.", cloze: "kohvi", alt: ["Ma joon teed."] });
    expect(answersFor(tea, "cloze")).toEqual(["kohvi", "teed."]);
  });

  it("finds the gap word regardless of case and punctuation", () => {
    const hello = item({ et: "Tere, Anna!", cloze: "tere", alt: ["Tervist, Anna!"] });
    expect(answersFor(hello, "cloze")).toEqual(["tere", "Tervist,"]);
  });

  it("keeps the whole alternative when its word count differs", () => {
    const longer = item({ et: "Ma joon kohvi.", cloze: "kohvi", alt: ["Ma joon hommikul kohvi."] });
    expect(answersFor(longer, "cloze")).toEqual(["kohvi", "Ma joon hommikul kohvi."]);
  });

  it("keeps the whole alternative when the gap word isn't a word of the sentence", () => {
    const stem = item({ et: "Ma joon kohvi.", cloze: "kohv", alt: ["Ma joon teed."] });
    expect(answersFor(stem, "cloze")).toEqual(["kohv", "Ma joon teed."]);
  });

  it("is the gap word alone without alternatives", () => {
    expect(answersFor(COFFEE, "cloze")).toEqual(["kohvi"]);
  });

  it("throws for cloze on an item without a gap", () => {
    expect(() => answersFor(item({ et: "Jah" }), "cloze")).toThrow(/u01-test/);
  });
});

describe("msPerChar", () => {
  it("divides by the normalised length", () => {
    expect(msPerChar(1800, "Tere, Anna!")).toBe(200); // "tere anna", 9 chars
  });

  it("times short and missing answers as 4 characters", () => {
    expect(msPerChar(1000, "Ei.")).toBe(250);
    expect(msPerChar(1000, undefined)).toBe(250);
  });
});

describe("SCORE", () => {
  it("counts a typo as half right", () => {
    expect(SCORE).toEqual({ ok: 1, almost: 0.5, wrong: 0 });
  });
});

describe("ratingFor", () => {
  type Card = Pick<CardState, "state" | "reps" | "hasFallenBack">;
  const REVIEWED: Card = { state: "review", reps: 2, hasFallenBack: false };
  const SPEEDS_20 = Array.from({ length: 20 }, () => 100); // median 100, Easy below 60

  const rate = (over: Partial<Parameters<typeof ratingFor>[0]> = {}) =>
    ratingFor({
      result: "ok",
      mode: "produce",
      card: REVIEWED,
      msPerChar: 59,
      speedMsPerChar: SPEEDS_20,
      ...over,
    });

  it("is Again for a wrong answer in every mode", () => {
    for (const mode of ["tiles", "produce", "cloze", "dictate"] satisfies AnswerMode[]) {
      expect(rate({ result: "wrong", mode })).toBe(RATING.again);
      expect(rate({ result: "wrong", mode, card: { ...REVIEWED, hasFallenBack: true } })).toBe(
        RATING.again,
      );
    }
  });

  it("is Good for a correct tile answer while the card hasn't fallen back", () => {
    expect(rate({ mode: "tiles" })).toBe(RATING.good);
    expect(rate({ mode: "tiles", result: "almost" })).toBe(RATING.good);
  });

  it("is Hard for a correct tile answer after a fallback", () => {
    const fallen = { ...REVIEWED, hasFallenBack: true };
    expect(rate({ mode: "tiles", card: fallen })).toBe(RATING.hard);
    expect(rate({ mode: "tiles", card: fallen, result: "almost" })).toBe(RATING.hard);
  });

  it("is Hard for a typo in the typed modes", () => {
    for (const mode of ["produce", "cloze", "dictate"] satisfies AnswerMode[]) {
      expect(rate({ result: "almost", mode })).toBe(RATING.hard);
    }
  });

  it("is Easy for a fast produce answer on a reviewed card with 20 speeds", () => {
    expect(rate()).toBe(RATING.easy);
  });

  it("is Good for a produce answer exactly at 0.6 × median", () => {
    expect(rate({ msPerChar: 60 })).toBe(RATING.good);
  });

  it.each<[string, Partial<Parameters<typeof ratingFor>[0]>]>([
    ["19 speeds", { speedMsPerChar: SPEEDS_20.slice(1) }],
    ["no speeds", { speedMsPerChar: [] }],
    ["reps 1", { card: { ...REVIEWED, reps: 1 } }],
    ["learning state", { card: { ...REVIEWED, state: "learning" } }],
    ["relearning state", { card: { ...REVIEWED, state: "relearning" } }],
    ["cloze", { mode: "cloze" }],
    ["dictate", { mode: "dictate" }],
  ])("is Good, not Easy, for a fast ok answer with %s", (_, over) => {
    expect(rate(over)).toBe(RATING.good);
  });

  it("uses the upper middle of an even window as the median, without sorting it in place", () => {
    // Sorted: ten 50s then ten 200s; element 10 is 200, so Easy is below 120.
    // A lower median (50) or the mean (125) would not make 100 Easy.
    const speeds = Array.from({ length: 20 }, (_, i) => (i % 2 === 0 ? 200 : 50));
    const before = [...speeds];
    expect(rate({ msPerChar: 100, speedMsPerChar: speeds })).toBe(RATING.easy);
    expect(rate({ msPerChar: 120, speedMsPerChar: speeds })).toBe(RATING.good);
    expect(speeds).toEqual(before);
  });
});
