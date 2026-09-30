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
