// Shared by the reducer tests: a two-unit content fixture, fixed times and
// event helpers.
import type { Content, Item } from "@/contracts/content";
import { eventSchema, type ProgressEvent } from "@/contracts/events";

const item = (id: string, fields: Partial<Item> = {}): Item => ({
  id,
  et: `et ${id}`,
  en: `en ${id}`,
  tags: ["g:test"],
  words: [],
  ...fields,
});

export const CONTENT: Content = {
  units: [
    {
      unit: 1,
      title: "Unit 1",
      goal: "Say hello",
      lessons: [
        {
          id: "u01-1",
          title: "Hello",
          situation: "Meeting someone",
          grammar: "<p>none</p>",
          items: [item("u01-tere"), item("u01-aitah"), item("u01-old", { removed: true })],
          shadow: [],
        },
      ],
      dialogue: {
        id: "u01-dialogue",
        title: "Café",
        lines: [{ who: "A", et: "Tere!", en: "Hello!" }],
        questions: [],
      },
    },
    {
      unit: 2,
      title: "Unit 2",
      goal: "Order coffee",
      lessons: [
        {
          id: "u02-1",
          title: "Coffee",
          situation: "At a café",
          grammar: "<p>none</p>",
          items: [item("u02-kohv")],
          shadow: [],
        },
      ],
    },
  ],
  tags: { "g:test": "Test", "s:length": "Vowel length" },
};

// 2026-09-30 02:30 UTC: 05:30 in Tallinn (+180), 21:30 the evening before at -300.
export const AT = Date.UTC(2026, 8, 30, 2, 30);
export const LATER = AT + 3_600_000;

let seq = 0;
export const nextId = (): string =>
  `01923b4c-5d6e-7${(seq++).toString(16).padStart(3, "0")}-8abc-0123456789ab`;

export function lessonEvent(ref: string, at = AT, offsetMin = 180): ProgressEvent {
  return eventSchema.parse({ id: nextId(), at, offsetMin, kind: "lesson", ref, data: {} });
}

// Recursively freezes, so any mutation of the input throws in strict mode.
export function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object") {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}

// Roughly the size of the real curriculum (12 units, ~470 items, ~35 tags), for
// replay property and speed tests. Every 25th item is removed.
export const SOUND_TAGS = ["s:length", "s:vowel", "s:stress"] as const;
const GRAMMAR_TAGS = Array.from({ length: 20 }, (_, n) => `g:grammar-${n}`);
const TOPIC_TAGS = Array.from({ length: 12 }, (_, n) => `t:topic-${n}`);

function bigUnit(unit: number): Content["units"][number] {
  const u = `u${unit.toString().padStart(2, "0")}`;
  const lessons = [1, 2, 3].map((lesson) => ({
    id: `${u}-${lesson}`,
    title: `Lesson ${lesson}`,
    situation: "Somewhere",
    grammar: "<p>none</p>",
    items: Array.from({ length: 13 }, (_, n) => {
      const serial = (unit * 3 + lesson) * 13 + n;
      return item(`${u}-${lesson}-w${n}`, {
        tags: [`g:grammar-${serial % 20}`, `t:topic-${serial % 12}`],
        ...(serial % 25 === 0 ? { removed: true } : {}),
      });
    }),
    shadow: [],
  }));
  const dialogue = {
    id: `${u}-dialogue`,
    title: "Dialogue",
    lines: [{ who: "A", et: "Tere!", en: "Hello!" }],
    questions: [],
  };
  return { unit, title: `Unit ${unit}`, goal: "Goal", lessons, dialogue };
}

export const BIG_CONTENT: Content = {
  units: Array.from({ length: 12 }, (_, n) => bigUnit(n + 1)),
  tags: Object.fromEntries(
    [...GRAMMAR_TAGS, ...TOPIC_TAGS, ...SOUND_TAGS].map((tag) => [tag, tag]),
  ),
};
