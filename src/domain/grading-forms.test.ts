import { describe, expect, it } from "vitest";

import type { Item } from "@/contracts/content";
import { grade } from "@/domain/grading";

const item = (fields: Partial<Item> & Pick<Item, "et">): Item => ({
  id: "u01-test",
  en: "test",
  tags: ["g:test"],
  words: [],
  ...fields,
});

describe("short and long pronoun forms", () => {
  it.each([
    ["Mina olen sakslane.", "Mina olen sakslane."],
    ["Mina olen sakslane.", "Ma olen sakslane."],
    ["Ma olen sakslane.", "Mina olen sakslane."],
    ["Ma olen sakslane.", "Ma olen sakslane."],
  ])("grades a produce answer ok against %s whichever form it uses (%s)", (et, answer) => {
    expect(grade(answer, item({ et }), "produce")).toBe("ok");
  });

  it.each([
    ["Ta", "Tema on kodus.", "Tema"],
    ["meie", "Me elame Tartus.", "Me"],
    ["su", "See on sinu raamat.", "sinu"],
    ["mu", "See on minu raamat.", "minu"],
  ])("grades %s ok in the gap for %s", (answer, et, cloze) => {
    expect(grade(answer, item({ et, cloze }), "cloze")).toBe("ok");
  });

  it("forgives the other form on a strict item but keeps ta and te apart", () => {
    const strict = item({ et: "Ta on kodus.", strict: true });
    expect(grade("Tema on kodus", strict, "produce")).toBe("ok");
    expect(grade("te on kodus", strict, "produce")).toBe("wrong");
    expect(grade("teie on kodus", strict, "produce")).toBe("wrong");
  });

  it("keeps other case forms apart, so mind for mu is wrong in a gap", () => {
    expect(grade("mind", item({ et: "See on mu raamat.", cloze: "mu" }), "cloze")).toBe("wrong");
  });

  it("keeps the slack of the phrase as written, so a typo in a long form is still almost", () => {
    expect(grade("Mna olen sakslane", item({ et: "Mina olen sakslane." }), "produce")).toBe(
      "almost",
    );
  });
});

describe("a miss only in the accents", () => {
  it("is almost in a short gap fill, where cloze has no slack", () => {
    const day = item({ et: "Head päevast!", cloze: "päevast" });
    expect(grade("paevast", day, "cloze")).toBe("almost");
  });

  it("stays almost in produce", () => {
    expect(grade("tanan", item({ et: "Tänan!" }), "produce")).toBe("almost");
  });

  it("is almost with more accent misses than the typo slack allows", () => {
    const outside = item({ et: "Täna on ilus päev õues." });
    expect(grade("Tana on ilus paev oues", outside, "produce")).toBe("almost");
  });

  it("is almost when the answer has an accent the target lacks", () => {
    expect(grade("kõht", item({ et: "See on mu koht.", cloze: "koht" }), "cloze")).toBe("almost");
  });

  it("counts together with a pronoun in its other form", () => {
    const eating = item({ et: "Ma söön täna õues." });
    expect(grade("Mina soon tana oues", eating, "produce")).toBe("almost");
  });

  it("stays wrong on a strict item", () => {
    const strict = item({ et: "Ta on õues.", strict: true });
    expect(grade("ta on oues", strict, "produce")).toBe("wrong");
  });

  it("stays wrong in a short gap when a letter is also wrong", () => {
    const day = item({ et: "Head päevast!", cloze: "päevast" });
    expect(grade("paevist", day, "cloze")).toBe("wrong");
  });
});
