// Hand-built fixture for shape.test.ts. Units 5, 6 and 11, four lessons, eight live
// items and two removed ones. The words are made up; each item says what it is for.
import { unitSchema } from "@/contracts/content";

interface Extra {
  alt?: string[];
  cloze?: string;
  hint?: string;
  removed?: true;
}

function item(id: string, et: string, tags: string[], words: string[], extra: Extra = {}) {
  return { id, et, en: "English", tags, words, ...extra };
}

function lesson(id: string, items: ReturnType<typeof item>[], shadow: string[]) {
  return { id, title: "Lesson", situation: "Somewhere", grammar: "<p>g</p>", items, shadow };
}

function unit(number: number, lessons: ReturnType<typeof lesson>[]) {
  return { unit: number, title: "Unit", goal: "Goal", lessons };
}

export const shapeUnits = [
  unit(5, [
    lesson(
      "u05-1",
      [
        // Exactly three new lemmas: printed, not flagged. Carries the alt and the cloze.
        item("f05-1-01", "Alfa beeta gamma.", ["t:topic", "g:first"], ["alfa", "beeta", "gamma"], {
          alt: ["Alfa beeta gamma ka."],
          cloze: "beeta",
          hint: "second",
        }),
        // Removed: four lemmas no earlier item has, which would flag it. The only g:late
        // carrier of this lesson. "jagatud" is first seen here, "gamma" has one live
        // item besides this one, and "kadunud", "kao" and "kustunud" are nowhere else.
        item(
          "f05-1-02",
          "Vana lause.",
          ["t:topic", "g:late"],
          ["jagatud", "kadunud", "kao", "kustunud", "gamma"],
          { alt: ["Vana variant."], cloze: "Vana", hint: "old", removed: true },
        ),
        // Removed and without a t: or g: tag.
        item("f05-1-03", "Sildita vana.", ["s:vowels"], ["beeta"], { removed: true }),
        // Live without a t: tag, and the proper name.
        item("f05-1-04", "Alfa Tartus.", ["g:first"], ["alfa", "Tartu"]),
      ],
      ["Varju rida."],
    ),
    lesson(
      "u05-2",
      [
        // g:first again: this lesson introduces nothing.
        item("f05-2-01", "Alfa delta.", ["t:topic", "g:first"], ["alfa", "delta"]),
        // Live without a g: tag.
        item("f05-2-02", "Beeta.", ["t:topic"], ["beeta"]),
      ],
      // Same string as an item: the set holds it once.
      ["Beeta."],
    ),
  ]),
  unit(6, [
    lesson(
      "u06-1",
      [
        // A c11 id placed in unit 6: first live g:late carrier, first live "jagatud".
        item("c11-1-01", "Jagatud asi.", ["t:topic", "g:late"], ["jagatud"]),
        // Four new lemmas: flagged.
        item(
          "f06-1-02",
          "Eps zeeta eeta teeta.",
          ["t:topic", "g:first"],
          ["eps", "zeeta", "eeta", "teeta"],
        ),
      ],
      [],
    ),
  ]),
  unit(11, [
    lesson(
      "u11-1",
      [
        // A pattern item with a time tag, then one without.
        item("f11-1-01", "Alfa eile.", ["t:topic", "g:modal-verbs", "g:simple-past"], ["alfa"]),
        item("f11-1-02", "Alfa delta jälle.", ["t:topic", "g:modal-verbs"], ["alfa", "delta"]),
      ],
      [],
    ),
  ]),
].map((u) => unitSchema.parse(u));
