// Progress statistics, ported from the old model.mjs. The planner reads
// lessonStatus, testStatus, unitStatus, tagStats, weakest and secPerReview; the rest feed
// the progress screen. Every "today" is read at the device's current offset
// (offsetMin), and so are card dates, which don't store their own (decision
// A15). Items marked removed count as absent everywhere.
import type { Content, Item, Lesson } from "@/contracts/content";
import type { DayKey, ProgressState } from "@/contracts/progress";
import { addDaysKey, dayKey, dayNumber } from "@/domain/days";
import { retrievability } from "@/domain/srs";

const MINUTE_MS = 60_000;
const ANSWER_MS_CAP = 60_000;
const MIN_SEC_PER_REVIEW = 4;
const DEFAULT_SEC_PER_REVIEW = 10;
const CAPACITY_DAYS = 14;
// Decision P5: 5 minutes keeps a streak alive on a bad day (the old app had 10).
const MIN_DAILY_MINUTES = 5;
const REVIEW_TIME_SHARE = 0.8;
// A unit is solid once this share of its items is in review with S ≥ 3 days.
const UNIT_GATE = 0.7;
const READY_STABILITY_DAYS = 3;
// Decision P4, the lesson floor: after this many practised days without a new
// lesson the next one is overdue. 5, so a learner who practises every day
// never goes more than 5 days without a new lesson. Days off don't count, so
// with days off the calendar gap is longer.
const LESSON_FLOOR_PRACTISED_DAYS = 5;
// Decision P4 (2026-10-02): in units 1 to 3 the first new lesson of a day
// started whatever the unit gate and the load check said. Gone since P19
// (2026-10-03); only the progress screen still reads it, until plan 58.
export const EARLY_UNITS = 3;
const FORECAST_DAYS = 7;
const WEAKEST_MIN_COUNT = 5;
const LEECH_LAPSES = 5;
const RUNWAY_DAYS = 7;
const RUNWAY_DEFAULT_PER_DAY = 8;

interface IndexedLesson {
  lesson: Lesson;
  unit: number;
  // Its items without the removed ones.
  items: readonly Item[];
}

interface Index {
  // Live items only.
  items: Map<string, Item>;
  // In curriculum order.
  lessons: IndexedLesson[];
}

const indexes = new WeakMap<Content, Index>();

function indexOf(content: Content): Index {
  let index = indexes.get(content);
  if (!index) {
    index = { items: new Map(), lessons: [] };
    for (const unit of content.units) {
      for (const lesson of unit.lessons) {
        const items = lesson.items.filter((item) => !item.removed);
        index.lessons.push({ lesson, unit: unit.unit, items });
        for (const item of items) index.items.set(item.id, item);
      }
    }
    indexes.set(content, index);
  }
  return index;
}

// The upper middle value, null for none.
function median(xs: readonly number[]): number | null {
  if (xs.length === 0) return null;
  const sorted = [...xs].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? null;
}

// Median seconds per recent answer, each capped at 60 s.
export function secPerReview(progress: ProgressState): number {
  const recent = progress.recentAnswerMs
    .filter((ms) => ms > 0)
    .map((ms) => Math.min(ms, ANSWER_MS_CAP) / 1000);
  // Floor at 4 s: nobody really answers faster, and a tiny value would inflate capacity.
  return Math.max(MIN_SEC_PER_REVIEW, median(recent) ?? DEFAULT_SEC_PER_REVIEW);
}

// Cards due on each of the next `days` days, today first; overdue counts as today.
export function dueForecast(
  content: Content,
  progress: ProgressState,
  nowMs: number,
  offsetMin: number,
  days = FORECAST_DAYS,
): number[] {
  const items = indexOf(content).items;
  const today = dayNumber(dayKey(nowMs, offsetMin));
  const out = Array.from({ length: days }, () => 0);
  for (const [id, card] of Object.entries(progress.cards)) {
    if (!items.has(id) || card.dueAtMs === null) continue;
    const d = Math.max(0, dayNumber(dayKey(card.dueAtMs, offsetMin)) - today);
    if (d < days) out[d] = (out[d] ?? 0) + 1;
  }
  return out;
}

// Reviews a day that fit into the time actually practised recently (at least 5 min).
export function dailyCapacity(progress: ProgressState, nowMs: number, offsetMin: number): number {
  const today = dayKey(nowMs, offsetMin);
  const mins: number[] = [];
  for (let i = 0; i < CAPACITY_DAYS; i++) {
    const day = progress.days[addDaysKey(today, -i)];
    if (day?.practiceMs) mins.push(day.practiceMs / MINUTE_MS);
  }
  const minutes = Math.max(MIN_DAILY_MINUTES, median(mins) ?? MIN_DAILY_MINUTES);
  return Math.floor((minutes * 60 * REVIEW_TIME_SHARE) / secPerReview(progress));
}

export interface UnitStatus {
  items: number;
  // Items with a card.
  learned: number;
  // Items in review with a stability of at least 3 days.
  ready: number;
  // Every lesson introduced.
  done: boolean;
  // Done and at least 70% ready (the old unit gate; the progress screen reads it until plan 58).
  solid: boolean;
}

// How far one unit is: introduced, learned and ready to build on.
export function unitStatus(content: Content, progress: ProgressState, unit: number): UnitStatus {
  const lessons = indexOf(content).lessons.filter((l) => l.unit === unit);
  const items = lessons.flatMap((l) => l.items.map((item) => item.id));
  const ready = items.filter((id) => {
    const card = progress.cards[id];
    return card?.state === "review" && (card.stabilityDays ?? 0) >= READY_STABILITY_DAYS;
  }).length;
  const done = lessons.every((l) => progress.lessons[l.lesson.id] !== undefined);
  return {
    items: items.length,
    learned: items.filter((id) => progress.cards[id] !== undefined).length,
    ready,
    done,
    solid: done && ready >= UNIT_GATE * items.length,
  };
}

export type LessonStatus =
  // Overdue: it may start whatever the load check says, and it opens the
  // session, before due learning cards and reviews.
  | { ok: true; lesson: Lesson; overdue?: true }
  | { ok: false; reason: "finished" }
  // The test of `unit`, the unit before the lesson's, is not passed (P19).
  | { ok: false; reason: "test"; unit: number }
  | { ok: false; reason: "load"; lesson: Lesson; projected: number; cap: number };

// Whether the learner practised on 5 or more days after the day the last
// lesson was started and before `today`. Days off don't count, so a long break
// makes nothing overdue, and neither does today, so the answer holds all day.
function isLessonOverdue(progress: ProgressState, today: DayKey): boolean {
  // Day keys sort as dates.
  const lastLessonDay = Object.values(progress.lessons).toSorted().at(-1);
  if (lastLessonDay === undefined) return false;
  const practised = Object.entries(progress.days).filter(
    ([key, day]) => key > lastLessonDay && key < today && day.practiceMs > 0,
  );
  return practised.length >= LESSON_FLOOR_PRACTISED_DAYS;
}

const isPassed = (p: ProgressState, unit: number) => p.tests[String(unit)]?.passed === true;

// Whether the next lesson may start now (P4 as amended 2026-10-03, P19): from
// the second unit on, the test of the unit before must be passed, and the
// lesson's items must not push a coming day's reviews over the daily capacity.
// A lesson that is overdue passes the load check, never a test.
export function lessonStatus(
  content: Content,
  progress: ProgressState,
  nowMs: number,
  offsetMin: number,
): LessonStatus {
  const next = indexOf(content).lessons.find((l) => progress.lessons[l.lesson.id] === undefined);
  if (!next) return { ok: false, reason: "finished" };
  const lesson = next.lesson;
  // The unit before in the curriculum; none for the first one.
  const prev = content.units[content.units.findIndex((u) => u.unit === next.unit) - 1]?.unit;
  if (prev !== undefined && !isPassed(progress, prev))
    return { ok: false, reason: "test", unit: prev };
  const today = dayKey(nowMs, offsetMin);
  if (isLessonOverdue(progress, today)) return { ok: true, lesson, overdue: true };
  const forecast = dueForecast(content, progress, nowMs, offsetMin);
  const items = indexOf(content).items;
  // Cards in review are in the forecast already; a passed test-out starts its cards there.
  const newToday = Object.entries(progress.cards).filter(
    ([id, card]) =>
      items.has(id) && card.state !== "review" && dayKey(card.introducedAtMs, offsetMin) === today,
  ).length;
  // New items graduate with a ~2-day interval, so today's new items all land on roughly the same day.
  const projected = Math.max(...forecast.slice(1)) + newToday + next.items.length;
  const cap = dailyCapacity(progress, nowMs, offsetMin);
  if (projected > cap) {
    return { ok: false, reason: "load", lesson, projected: Math.round(projected), cap };
  }
  return { ok: true, lesson };
}

export interface TestStatus {
  // The lowest unit whose lessons are all introduced and whose test is not
  // passed, and whether it was tried today (one attempt a day); null for none.
  gate: { unit: number; today: boolean } | null;
  // Whether `unit` may be tested out of: none of its lessons introduced, its
  // test not passed and not tried today.
  outFor: (unit: number) => boolean;
}

// Which unit tests may be taken now (P19).
export function testStatus(
  content: Content,
  progress: ProgressState,
  nowMs: number,
  offsetMin: number,
): TestStatus {
  const today = dayKey(nowMs, offsetMin);
  const tried = (unit: number): boolean => progress.tests[String(unit)]?.lastDay === today;
  const lessons = indexOf(content).lessons;
  const isIn = (l: IndexedLesson): boolean => progress.lessons[l.lesson.id] !== undefined;
  const gate = content.units.find(
    (u) => !isPassed(progress, u.unit) && lessons.every((l) => l.unit !== u.unit || isIn(l)),
  )?.unit;
  // A unit not in the content has no lesson, and no test-out.
  const untouched = (unit: number): boolean =>
    lessons.some((l) => l.unit === unit) && !lessons.some((l) => l.unit === unit && isIn(l));
  return {
    gate: gate === undefined ? null : { unit: gate, today: tried(gate) },
    outFor: (unit) => untouched(unit) && !isPassed(progress, unit) && !tried(unit),
  };
}

const MODE_LABELS: Readonly<Record<string, string>> = {
  "m:produce": "Exercise: English → Estonian",
  "m:dictate": "Exercise: dictation",
  "m:cloze": "Exercise: fill the gap",
};

// The learner-facing name of a tag, falling back to the tag itself.
export function tagLabel(content: Content, tag: string): string {
  return content.tags[tag] ?? MODE_LABELS[tag] ?? tag;
}

export interface TagStat {
  tag: string;
  label: string;
  accuracy: number;
  count: number;
  // Mean recall probability of the tag's cards past learning, null for none.
  recall: number | null;
}

// Accuracy and current recall per tag the learner has answered.
export function tagStats(
  content: Content,
  progress: ProgressState,
  nowMs: number,
  offsetMin: number,
): TagStat[] {
  const items = indexOf(content).items;
  const byTag = new Map<string, number[]>();
  for (const [id, card] of Object.entries(progress.cards)) {
    const item = items.get(id);
    if (!item || card.state === "learning") continue;
    const recall = retrievability(card, nowMs, offsetMin);
    for (const tag of item.tags) byTag.set(tag, [...(byTag.get(tag) ?? []), recall]);
  }
  return Object.entries(progress.tags).map(([tag, t]) => {
    const recalls = byTag.get(tag);
    return {
      tag,
      label: tagLabel(content, tag),
      accuracy: t.accuracy,
      count: t.count,
      recall: recalls ? recalls.reduce((a, b) => a + b, 0) / recalls.length : null,
    };
  });
}

// Tags with enough answers, weakest first: by accuracy, then by recall.
export function weakest(
  stats: readonly TagStat[],
  prefix = "",
  minCount = WEAKEST_MIN_COUNT,
): TagStat[] {
  return stats
    .filter((s) => s.count >= minCount && s.tag.startsWith(prefix))
    .sort((a, b) => a.accuracy - b.accuracy || (a.recall ?? 1) - (b.recall ?? 1));
}

export interface Leech {
  id: string;
  item: Item;
  lapses: number;
  // The last wrong answers, newest last.
  wrong: string[];
}

// Cards forgotten again and again (5 lapses or more), with what was typed.
export function leeches(content: Content, progress: ProgressState): Leech[] {
  const items = indexOf(content).items;
  const out: Leech[] = [];
  for (const [id, card] of Object.entries(progress.cards)) {
    const item = items.get(id);
    if (!item || card.lapses < LEECH_LAPSES) continue;
    out.push({ id, item, lapses: card.lapses, wrong: [...card.lastWrongAnswers] });
  }
  return out;
}

export interface Wordlists {
  a1: readonly string[];
  a2: readonly string[];
}

export interface Coverage {
  a1: number;
  a1Total: number;
  a2: number;
  a2Total: number;
}

// How many words of each list the learner has met. The lists come from the
// caller: they are never shipped in the app (decision L7).
export function coverage(
  content: Content,
  progress: ProgressState,
  wordlists: Wordlists,
): Coverage {
  const items = indexOf(content).items;
  const known = new Set<string>();
  for (const id of Object.keys(progress.cards)) {
    for (const word of items.get(id)?.words ?? []) known.add(word);
  }
  const count = (list: readonly string[]): number => list.filter((w) => known.has(w)).length;
  return {
    a1: count(wordlists.a1),
    a1Total: wordlists.a1.length,
    a2: count(wordlists.a2),
    a2Total: wordlists.a2.length,
  };
}

// Decision P5: a day earns its petal from 3 minutes of practice.
export const PETAL_MS = 3 * MINUTE_MS;

export function hasPetal(day: ProgressState["days"][string] | undefined): boolean {
  return (day?.practiceMs ?? 0) >= PETAL_MS;
}

// Days in a row with a petal, up to today; today without one yet doesn't break it.
export function streak(progress: ProgressState, nowMs: number, offsetMin: number): number {
  const today = dayKey(nowMs, offsetMin);
  let key = hasPetal(progress.days[today]) ? today : addDaysKey(today, -1);
  let n = 0;
  while (hasPetal(progress.days[key])) {
    n++;
    key = addDaysKey(key, -1);
  }
  return n;
}

export interface Runway {
  // Items without a card yet.
  left: number;
  days: number;
}

// Days of new material left at the recent pace (items per practised day).
export function runway(
  content: Content,
  progress: ProgressState,
  nowMs: number,
  offsetMin: number,
): Runway {
  const left = [...indexOf(content).items.keys()].filter((id) => !progress.cards[id]).length;
  const today = dayKey(nowMs, offsetMin);
  const recent: number[] = [];
  for (let i = 0; i < RUNWAY_DAYS; i++) {
    const day = progress.days[addDaysKey(today, -i)];
    if (day?.fresh) recent.push(day.fresh);
  }
  const perDay = recent.length
    ? recent.reduce((a, b) => a + b, 0) / RUNWAY_DAYS
    : RUNWAY_DEFAULT_PER_DAY;
  return { left, days: perDay ? Math.floor(left / perDay) : Infinity };
}
