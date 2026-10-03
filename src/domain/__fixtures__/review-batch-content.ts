// Plan 51: more reviews due than one review session takes. Three introduced
// lessons of 15 items each, all their cards due today, and a fourth lesson
// not started. Times and card builders are planner-content's.
import type { Content, Item } from "@/contracts/content";
import type { ProgressState } from "@/contracts/progress";
import { card, DAY_MS, NOW, progress } from "@/domain/__fixtures__/planner-content";

type Lesson = Content["units"][number]["lessons"][number];

const item = (id: string): Item => ({
  id,
  et: `et ${id}`,
  en: `en ${id}`,
  tags: ["g:test"],
  words: [],
});

const lesson = (id: string): Lesson => ({
  id,
  title: `Lesson ${id}`,
  situation: "Somewhere",
  grammar: "<p>none</p>",
  items: Array.from({ length: 15 }, (_, n) => item(`${id}-${String(n + 1).padStart(2, "0")}`)),
  shadow: [],
});

const LESSONS = ["u01-1", "u01-2", "u01-3"].map(lesson);

export const BATCH_CONTENT: Content = {
  units: [{ unit: 1, title: "Unit 1", goal: "Goal", lessons: [...LESSONS, lesson("u01-4")] }],
  tags: { "g:test": "Test" },
};

// The 45 cards due today, in lesson order.
export const DUE_IDS = LESSONS.flatMap((l) => l.items.map((i) => i.id));

// Every card of the first three lessons due now, last reviewed ten days ago.
export const BATCH_PROGRESS: ProgressState = progress({
  lessons: { "u01-1": "2026-09-10", "u01-2": "2026-09-11", "u01-3": "2026-09-12" },
  cards: Object.fromEntries(
    DUE_IDS.map((id) => [id, card({ dueAtMs: NOW, lastReviewAtMs: NOW - 10 * DAY_MS })]),
  ),
});
