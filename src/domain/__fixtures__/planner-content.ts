// Shared by the stats and planner tests: a two-unit content fixture with ten
// live items in unit 1 (so 70% is exactly 7), a fixed clock and builders for
// hand-made progress states.
import type { Content, Item } from "@/contracts/content";
import type { CardState, DayState, ProgressState } from "@/contracts/progress";
import { emptyState } from "@/domain/reducer";

const item = (id: string, fields: Partial<Item> = {}): Item => ({
  id,
  et: `et ${id}`,
  en: `en ${id}`,
  tags: ["g:test"],
  words: [],
  ...fields,
});

const lesson = (id: string, items: Item[]): Content["units"][number]["lessons"][number] => ({
  id,
  title: `Lesson ${id}`,
  situation: "Somewhere",
  grammar: "<p>none</p>",
  items,
  shadow: [],
});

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
        ),
        lesson("u01-2", [
          ...UNIT1_ITEMS.slice(5).map((id) => item(id, { tags: ["g:case"], words: [id] })),
          item("u01-gone", { removed: true, words: ["gone"] }),
        ]),
      ],
    },
    {
      unit: 2,
      title: "Unit 2",
      goal: "Order coffee",
      lessons: [
        lesson(
          "u02-1",
          ["u02-kohv", "u02-tee", "u02-vesi"].map((id) => item(id, { tags: ["t:food"] })),
        ),
      ],
    },
  ],
  tags: { "g:greeting": "Greetings", "g:case": "Cases", "t:people": "People", "t:food": "Food" },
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
