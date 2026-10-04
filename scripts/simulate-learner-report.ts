// The report part of the backlog simulation (plan 29, plan 57): the inputs it
// runs on, the per-profile metrics, and the input lines and tables it prints.
// Pure: it reads simulation results and content, and runs nothing itself.
import { TRIALS } from "@/app/session/sound-trials";
import type { Content, Lesson } from "@/contracts/content";
import type { DayKey, ProgressState } from "@/contracts/progress";
import { dayKey, dayNumber } from "@/domain/days";
import { estimateLessonMs } from "@/domain/planner";
import { emptyState } from "@/domain/reducer";
import { secPerReview } from "@/domain/stats";

import type { DayRecord, simulate } from "./simulate-learner";

export const SEED = 20_261_001;
// Monday 2026-06-01, 19:00 in Tallinn (EEST, UTC+3). Day 1 is a Monday.
export const START_MS = Date.UTC(2026, 5, 1, 16, 0, 0);
export const OFFSET_MIN = 180;
export const MINUTE_MS = 60_000;
const WEEKS = 12;
export const DAYS = WEEKS * 7;
const STARVED_AFTER_DAYS = 7;
// The eager learner starts no session after this much practice in a day.
export const EAGER_DAY_MS = 120 * MINUTE_MS;
// The first 30 days, for the most cards due on one day.
export const EARLY_DAYS = 30;

export const ACCURACIES = [70, 85, 95] as const;
export const SPEEDS = { fast: 5, typical: 9, slow: 15 } as const;

// A learner who knows some Estonian already (plan 57): 97% right, 5 s an answer, every day.
export const ADVANCED = { accuracy: 0.97, secPerAnswer: SPEEDS.fast, schedule: "daily" } as const;

// What the gap counter reads of a day: lessons started, and lessons not
// started yet after it.
export type GapDay = Pick<DayRecord, "lessonsStarted" | "lessonsRemaining">;

// The longest run of calendar days without a new lesson while lessons remain.
// Days off and days with nothing due are days too, so they count. Days after
// the course's last lesson was started don't, and a run still open on the last
// day counts as far as it got.
export function longestLessonGap(days: readonly GapDay[]): number {
  let [run, longest] = [0, 0];
  for (const day of days) {
    run = day.lessonsStarted > 0 || day.lessonsRemaining === 0 ? 0 : run + 1;
    longest = Math.max(longest, run);
  }
  return longest;
}

// Plan 29's bar: more than 7 days in a row without a new lesson.
export const isStarved = (days: readonly GapDay[]): boolean =>
  longestLessonGap(days) > STARVED_AFTER_DAYS;

// One finished unit test (gate or test-out), on the simulated day it was taken.
export interface Attempt {
  unit: number;
  day: number;
  passed: boolean;
}

// The most failed attempts in a row at one unit's test.
export function longestFailRun(attempts: readonly Attempt[]): number {
  const runs = new Map<number, number>();
  let longest = 0;
  for (const a of attempts) {
    const run = a.passed ? 0 : (runs.get(a.unit) ?? 0) + 1;
    runs.set(a.unit, run);
    longest = Math.max(longest, run);
  }
  return longest;
}

// Of the units whose test was taken, how many passed it the first time, as "passed/taken".
export function firstPasses(attempts: readonly Attempt[]): string {
  const firsts = attempts.filter((a, i) => attempts.findIndex((b) => b.unit === a.unit) === i);
  return `${firsts.filter((a) => a.passed).length}/${firsts.length}`;
}

// Per unit whose lessons are all introduced: calendar days from the day the
// last of them was to the day its test passed, or to `lastDay` while it isn't.
// The longest of them, 0 for none. A passed test-out waits 0 days.
export function longestTestWait(content: Content, state: ProgressState, lastDay: DayKey): number {
  const waits = content.units.flatMap((unit) => {
    const days = unit.lessons.flatMap((lesson) => state.lessons[lesson.id] ?? []);
    const opened = days.toSorted().at(-1);
    if (opened === undefined || days.length < unit.lessons.length) return [];
    const test = state.tests[String(unit.unit)];
    return [dayNumber(test?.passed ? test.lastDay : lastDay) - dayNumber(opened)];
  });
  return Math.max(0, ...waits);
}

export const allLessons = (content: Content): Lesson[] =>
  content.units.flatMap((unit) => unit.lessons);

// The part of estimateLessonMs that isn't answers: LESSON_BASE_MS + items × LESSON_ITEM_MS.
export function lessonIntroMs(lesson: Lesson, progress: ProgressState): number {
  const items = lesson.items.filter((item) => !item.removed).length;
  return Math.round(estimateLessonMs(lesson, progress) - items * 2 * secPerReview(progress) * 1000);
}

type Simulation = ReturnType<typeof simulate>;
type Row = Readonly<Record<string, string | number | boolean>>;

// The rows' field names as a header, then their values, in left-aligned columns.
export function table(rows: readonly Row[]): string[] {
  const cells = [Object.keys(rows[0] ?? {}), ...rows.map((row) => Object.values(row).map(String))];
  const width = (i: number): number => Math.max(...cells.map((row) => row[i]?.length ?? 0));
  return cells.map((row) =>
    row
      .map((cell, i) => cell.padEnd(width(i)))
      .join("  ")
      .trimEnd(),
  );
}

export function inputLines(content: Content): string[] {
  const lessons = allLessons(content);
  const live = lessons.flatMap((lesson) => lesson.items).filter((item) => !item.removed);
  const first = lessons[0];
  if (!first) throw new Error("content has no lesson");
  const baseMs = lessonIntroMs({ ...first, items: [] }, emptyState());
  const itemMs = lessonIntroMs({ ...first, items: first.items.slice(0, 1) }, emptyState()) - baseMs;
  const speeds = Object.entries(SPEEDS).map(([name, sec]) => `${name} ${sec} s`);
  return [
    "== Inputs ==",
    `seed: ${SEED} (per profile: FNV-1a of "seed:profile name" into mulberry32)`,
    `start: ${dayKey(START_MS, OFFSET_MIN)} (a Monday), every session at 19:00 local, offsetMin ${OFFSET_MIN}`,
    `length: ${WEEKS} weeks (${DAYS} days), no leftovers`,
    `steady learners: accuracy ${ACCURACIES.join(", ")} % · seconds per answer: ${speeds.join(", ")};`,
    "  per practised day a review when cards are due (one batch), then the unit's gate test when",
    "  it is offered, else a new lesson when one may start",
    `eager: ${ADVANCED.accuracy * 100} %, ${ADVANCED.secPerAnswer} s, daily; lesson, gate test or review (in that order) back to back`,
    `  while one is offered, no session started after ${EAGER_DAY_MS / MINUTE_MS} minutes of practice that day`,
    `test-out: ${ADVANCED.accuracy * 100} %, ${ADVANCED.secPerAnswer} s, daily; on day 1 a test-out of every unit that offers one,`,
    "  in order, then a review when cards are due, every day, and no lessons",
    "schedules: daily = every day; gaps = Saturday and Sunday off every week",
    "answer: data.ms = seconds per answer × 1000, and the clock moves on by the same",
    `lesson intro: LESSON_BASE_MS + items × LESSON_ITEM_MS = ${baseMs} ms + items × ${itemMs} ms`,
    `sound pick: seconds per answer, ${TRIALS} picks a drill · dialogue question: seconds per answer`,
    "grades: hit = ok, rated Good (Hard for a tile answer after a fallback), never Easy;",
    "  miss = wrong, rated Again; tiles or typing as the reducer's inputMode says;",
    "  sound picks, dialogue questions and test answers are right with the same accuracy;",
    "  no typos, so a test answer is never almost; a gate test logs its answers, a test-out none",
    `content: ${content.units.length} units, ${lessons.length} lessons, ${live.length} items`,
    `gap: longest run of calendar days without a new lesson while lessons remain (days off count); starved = more than ${STARVED_AFTER_DAYS}`,
  ];
}

// One row of the summary table; the fields are its columns.
export function summaryRow(sim: Simulation): Row {
  const practised = sim.days.filter((d) => d.practised);
  // Practised days without a new lesson while lessons remain, by the status at session start.
  const blocked = (status: string): number =>
    practised.filter(
      (d) => d.lessonsStarted === 0 && d.lessonsRemaining > 0 && d.statusAtStart.startsWith(status),
    ).length;
  const sum = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0);
  return {
    profile: sim.profile.name,
    schedule: sim.profile.schedule,
    lessonsStarted: sum(sim.days.map((d) => d.lessonsStarted)),
    lastLessonDay: sim.days.findLast((d) => d.lessonsStarted > 0)?.day ?? "-",
    allLessonsDay: sim.days.find((d) => d.lessonsRemaining === 0)?.day ?? "-",
    longestGap: longestLessonGap(sim.days),
    starved: isStarved(sim.days) ? "yes" : "no",
    tests: sim.attempts.length,
    firstPass: firstPasses(sim.attempts),
    failRun: longestFailRun(sim.attempts),
    testWait: sim.testWait,
    gateDays: blocked("test"),
    loadDays: blocked("load"),
    okDays: blocked("ok"),
    maxDue: Math.max(...sim.days.map((d) => d.due)),
    maxDue30: Math.max(...sim.days.slice(0, EARLY_DAYS).map((d) => d.due)),
    reviewsPerDay: (sum(practised.map((d) => d.reviews)) / practised.length).toFixed(1),
    secPerReview: sim.secPerReview,
    dailyCapacity: sim.dailyCapacity,
  };
}
