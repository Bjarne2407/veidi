// Shared by the stats and planner tests: a two-unit content fixture with ten
// live items in unit 1 (so 70% is exactly 7), a unit 1 dialogue, sound pairs,
// a fixed clock and builders for hand-made progress states.
import type { Content, Item, SoundPair } from "@/contracts/content";
import {
  type AnswerMode,
  type AnswerResult,
  eventSchema,
  type ProgressEvent,
  type Rating,
} from "@/contracts/events";
import type { CardState, DayState, ProgressState } from "@/contracts/progress";
import { nextId } from "@/domain/__fixtures__/reducer-content";
import { emptyState } from "@/domain/reducer";

const item = (id: string, fields: Partial<Item> = {}): Item => ({
  id,
  et: `et ${id}`,
  en: `en ${id}`,
  tags: ["g:test"],
  words: [],
  ...fields,
});

const lesson = (
  id: string,
  items: Item[],
  pairs?: SoundPair[],
): Content["units"][number]["lessons"][number] => ({
  id,
  title: `Lesson ${id}`,
  situation: "Somewhere",
  grammar: "<p>none</p>",
  ...(pairs ? { sound: { note: "<p>Listen.</p>", pairs } } : {}),
  items,
  shadow: [],
});

const pair = (tag: string, a: string, b: string): SoundPair => ({
  tag,
  words: [
    { et: a, en: `en ${a}` },
    { et: b, en: `en ${b}` },
  ],
});

// u01-1 has a vowel-length and a vowel pair; u01-2 repeats the length pair and adds one.
export const SOUND_PAIRS = {
  sada: pair("s:length", "sada", "saada"),
  kala: pair("s:vowel", "kala", "kola"),
  lina: pair("s:length", "lina", "linna"),
};

export const UNIT1_ITEMS = Array.from({ length: 10 }, (_, n) => `u01-w${n}`);

export const PLANNER_CONTENT: Content = {
  units: [
    {
      unit: 1,
      title: "Unit 1",
      goal: "Say hello",
      lessons: [
        lesson(
          "u01-1",
          UNIT1_ITEMS.slice(0, 5).map((id) =>
            item(id, { tags: ["g:greeting", "t:people"], words: [id] }),
          ),
          [SOUND_PAIRS.sada, SOUND_PAIRS.kala],
        ),
        lesson(
          "u01-2",
          [
            ...UNIT1_ITEMS.slice(5, 9).map((id) => item(id, { tags: ["g:case"], words: [id] })),
            item("u01-w9", { tags: ["g:case", "s:length"], words: ["u01-w9"] }),
            item("u01-gone", { removed: true, words: ["gone"] }),
          ],
          [SOUND_PAIRS.sada, SOUND_PAIRS.lina],
        ),
      ],
      dialogue: {
        id: "u01-dialogue",
        title: "Meeting",
        lines: [{ who: "A", et: "Tere!", en: "Hello!" }],
        questions: [],
      },
    },
    {
      unit: 2,
      title: "Unit 2",
      goal: "Order coffee",
      lessons: [
        lesson("u02-1", [
          item("u02-kohv", { tags: ["t:food"] }),
          item("u02-tee", { tags: ["t:food"] }),
          item("u02-vesi", { tags: ["t:food"], cloze: "vesi", hint: "water" }),
        ]),
      ],
    },
  ],
  tags: {
    "g:greeting": "Greetings",
    "g:case": "Cases",
    "t:people": "People",
    "t:food": "Food",
    "s:length": "Vowel length",
    "s:vowel": "Vowels",
  },
};

// 2026-09-30 12:00 UTC: 15:00 in Tallinn (+180), so today is 2026-09-30.
export const NOW = Date.UTC(2026, 8, 30, 12, 0);
export const OFFSET = 180;
export const DAY_MS = 86_400_000;

// A settled review card: stable for 10 days, last reviewed 2 days ago, due in 8.
export function card(fields: Partial<CardState> = {}): CardState {
  return {
    state: "review",
    step: null,
    stabilityDays: 10,
    difficulty: 5,
    dueAtMs: NOW + 8 * DAY_MS,
    lastReviewAtMs: NOW - 2 * DAY_MS,
    reps: 3,
    lapses: 0,
    introducedAtMs: NOW - 10 * DAY_MS,
    inputMode: "typing",
    tileCorrect: 0,
    typedWrongStreak: 0,
    hasFallenBack: false,
    lastWrongAnswers: [],
    ...fields,
  };
}

export function day(fields: Partial<DayState> = {}): DayState {
  return { practiceMs: 0, reviews: 0, correct: 0, fresh: 0, ...fields };
}

export function progress(fields: Partial<ProgressState> = {}): ProgressState {
  return { ...emptyState(), ...fields };
}

// An answer event on one item, for building card states through the reducer.
export function answerEvent(
  ref: string,
  mode: AnswerMode,
  result: AnswerResult,
  rating: Rating,
  at: number,
): ProgressEvent {
  const data = { mode, result, rating, ms: 3_000 };
  return eventSchema.parse({ id: nextId(), at, offsetMin: OFFSET, kind: "answer", ref, data });
}
