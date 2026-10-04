// Plan 57: units to sample a unit test from. Every lesson has one removed item,
// and every other live item has a gap.
// Unit 1: three lessons, 18 + 17 + 17 = 52 live items.
// Unit 2: four lessons of 10 live items each.
// Unit 3: three lessons, 4 + 3 + 5 = 12 live items, fewer than a test asks.
// Unit 4: three lessons, 2 + 10 + 10 live items, the first short of its share.
import type { Content, Item } from "@/contracts/content";

type Lesson = Content["units"][number]["lessons"][number];

const item = (id: string, n: number): Item => ({
  id,
  et: `et ${id}`,
  en: `en ${id}`,
  ...(n % 2 === 0 ? { cloze: `gap${n}`, hint: "hint" } : {}),
  tags: ["g:test"],
  words: [],
});

const lesson = (id: string, live: number): Lesson => ({
  id,
  title: `Lesson ${id}`,
  situation: "Somewhere",
  grammar: "<p>none</p>",
  items: [
    ...Array.from({ length: live }, (_, n) => item(`${id}-${String(n + 1).padStart(2, "0")}`, n)),
    { ...item(`${id}-gone`, 0), removed: true },
  ],
  shadow: [],
});

const unit = (n: number, lives: readonly number[]): Content["units"][number] => ({
  unit: n,
  title: `Unit ${n}`,
  goal: "Goal",
  lessons: lives.map((live, i) => lesson(`u0${n}-${i + 1}`, live)),
});

export const TEST_CONTENT: Content = {
  units: [
    unit(1, [18, 17, 17]),
    unit(2, [10, 10, 10, 10]),
    unit(3, [4, 3, 5]),
    unit(4, [2, 10, 10]),
  ],
  tags: { "g:test": "Test" },
};

export const itemsOf = (n: number): Item[] =>
  TEST_CONTENT.units.find((u) => u.unit === n)?.lessons.flatMap((l) => l.items) ?? [];
