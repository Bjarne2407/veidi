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
