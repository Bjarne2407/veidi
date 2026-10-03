// Plan 48: content shaped like unit 1 for the first-day fixture. Three lessons
// of 11, 12 and 13 items, sound notes with two pairs each on the first two, a
// unit dialogue with one question, and a small unit 2 behind the unit gate.
// Texts are placeholders (a domain test may not import content/). Every other
// item has a gap, so a typed learning card shows as cloze or produce.
import type { Content, Item, SoundPair } from "@/contracts/content";

type Lesson = Content["units"][number]["lessons"][number];

const item = (id: string, n: number, tags: string[]): Item => ({
  id,
  et: `tere ${id}`,
  en: `hello ${id}`,
  tags,
  words: ["tere", id],
  ...(n % 2 === 0 ? { cloze: "tere", hint: "hello" } : {}),
});

const pair = (tag: string, a: string, b: string): SoundPair => ({
  tag,
  words: [
    { et: a, en: `en ${a}` },
    { et: b, en: `en ${b}` },
  ],
});

const ids = (lessonId: string, count: number): string[] =>
  Array.from({ length: count }, (_, n) => `${lessonId}-${String(n + 1).padStart(2, "0")}`);

const lesson = (id: string, count: number, tags: string[], pairs: SoundPair[] = []): Lesson => ({
  id,
  title: `Lesson ${id}`,
  situation: "Somewhere",
  grammar: "<p>none</p>",
  ...(pairs.length ? { sound: { note: "<p>Listen.</p>", pairs } } : {}),
  items: ids(id, count).map((i, n) => item(i, n, tags)),
  shadow: [],
});

// Item ids per lesson, in lesson order.
export const FIRST_DAY_ITEMS = {
  "u01-1": ids("u01-1", 11),
  "u01-2": ids("u01-2", 12),
  "u01-3": ids("u01-3", 13),
} as const;

export const FIRST_DAY_CONTENT: Content = {
  units: [
    {
      unit: 1,
      title: "Unit 1",
      goal: "Say hello",
      lessons: [
        lesson(
          "u01-1",
          11,
          ["t:greetings", "g:sounds-alphabet"],
          [pair("s:o-tilde", "sõna", "sona"), pair("s:umlaut", "müüa", "muua")],
        ),
        lesson(
          "u01-2",
          12,
          ["t:survival", "g:sound-length"],
          [pair("s:length", "sada", "saada"), pair("s:stops", "kabi", "kapi")],
        ),
        lesson("u01-3", 13, ["t:not-understanding", "g:sound-length"]),
      ],
      dialogue: {
        id: "u01-dialogue",
        title: "At the desk",
        lines: [{ who: "A", et: "Tere!", en: "Hello!" }],
        questions: [{ q: "Who says hello?", options: ["A", "B"], answer: 0 }],
      },
    },
    {
      unit: 2,
      title: "Unit 2",
      goal: "Order coffee",
      lessons: [lesson("u02-1", 3, ["t:food", "g:case"])],
    },
  ],
  tags: {
    "t:greetings": "Greetings",
    "t:survival": "Survival",
    "t:not-understanding": "Not understanding",
    "t:food": "Food",
    "g:sounds-alphabet": "Sounds and letters",
    "g:sound-length": "Sound length",
    "g:case": "Cases",
    "s:o-tilde": "The õ sound",
    "s:umlaut": "ä, ö and ü",
    "s:length": "Sound length",
    "s:stops": "b, d, g and p, t, k",
  },
};
