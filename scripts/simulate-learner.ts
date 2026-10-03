// Backlog simulation (plan 29, step 3): synthetic learners practise for 12
// weeks through the real session controller, planner, reducer and SRS. Prints
// per profile and day what was due, what got reviewed and which lessons
// started, and per profile the longest run of days without a new lesson.
//   pnpm tsx scripts/simulate-learner.ts [--summary]
// Deterministic: the clock is arithmetic from START_MS, accuracy draws come
// from a PRNG seeded with SEED and the profile name, and event ids are built
// from the event time, a counter and the profile name.
import { pathToFileURL } from "node:url";

import { TRIALS } from "@/app/session/sound-trials";
import { createSessionController, type SessionController } from "@/client/session-controller";
import type { Activity, CardActivity } from "@/contracts/activity";
import { type Content, contentSchema, type Lesson } from "@/contracts/content";
import { type ProgressEvent, RATING } from "@/contracts/events";
import type { ProgressState } from "@/contracts/progress";
import { dayKey } from "@/domain/days";
import { answersFor } from "@/domain/grading";
import { estimateLessonMs } from "@/domain/planner";
import { emptyState } from "@/domain/reducer";
import {
  dailyCapacity,
  dueForecast,
  EARLY_UNITS,
  lessonStatus,
  secPerReview,
} from "@/domain/stats";
import { content as generated } from "@/generated/content";

const SEED = 20_261_001;
// Monday 2026-06-01, 19:00 in Tallinn (EEST, UTC+3). Day 1 is a Monday.
const START_MS = Date.UTC(2026, 5, 1, 16, 0, 0);
const OFFSET_MIN = 180;
const DAY_MS = 86_400_000;
const MINUTE_MS = 60_000;
const WEEKS = 12;
const DAYS = WEEKS * 7;
// The gap schedule skips Saturday and Sunday (day index 5 and 6 of each week).
const DAYS_OFF: readonly number[] = [5, 6];
const STARVED_AFTER_DAYS = 7;
// Never within typo slack of an Estonian answer, so a miss always grades wrong.
const WRONG_ANSWER = "x";

const ACCURACIES = [70, 85, 95] as const;
const SPEEDS = { fast: 5, typical: 9, slow: 15 } as const;
const SCHEDULES = ["daily", "gaps"] as const;

// The 18 learners: every accuracy at every speed on both schedules.
export function profiles() {
  return ACCURACIES.flatMap((acc) =>
    Object.entries(SPEEDS).flatMap(([speed, secPerAnswer]) =>
      SCHEDULES.map((schedule) => ({
        name: `acc${acc}-${speed}-${schedule}`,
        // Chance of a right answer, 0 to 1.
        accuracy: acc / 100,
        secPerAnswer,
        schedule,
      })),
    ),
  );
}

export type Profile = ReturnType<typeof profiles>[number];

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

// Practised days without a new lesson while lessons of units 1 to 3 remain
// (`later` = lessons in units 4 and on). Plan 48: 0 for a learner who
// practises daily, unless a lesson doesn't fit the session.
export const earlyMissed = (days: readonly (GapDay & { practised: boolean })[], later: number) =>
  days.filter((d) => d.practised && d.lessonsStarted === 0 && d.lessonsRemaining > later).length;

// FNV-1a over the string, as an unsigned 32-bit number.
function hash32(s: string): number {
  let h = 2_166_136_261;
  for (const ch of s) h = Math.imul(h ^ (ch.codePointAt(0) ?? 0), 16_777_619);
  return h >>> 0;
}

// mulberry32: a small seeded PRNG, uniform in [0, 1).
function prng(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d_2b_79_f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const hex = (n: number, width: number): string => n.toString(16).padStart(width, "0");

// A UUIDv7-shaped id: the event time, then a counter (so ids sort in the order
// the events were logged), then the profile's hash.
function eventId(atMs: number, seq: number, profileHash: number): string {
  const time = hex(atMs, 12);
  const count = hex(seq, 6);
  return `${time.slice(0, 8)}-${time.slice(8)}-7${count.slice(0, 3)}-8${count.slice(3)}-${hex(profileHash, 12)}`;
}

const allLessons = (content: Content): Lesson[] => content.units.flatMap((unit) => unit.lessons);

function newLearner(profile: Profile, content: Content) {
  const random = prng(hash32(`${SEED}:${profile.name}`));
  const lessons = allLessons(content);
  const events: ProgressEvent[] = [];
  return {
    profile,
    content,
    items: new Map(lessons.flatMap((lesson) => lesson.items).map((item) => [item.id, item])),
    clock: { ms: START_MS },
    // True with the profile's accuracy.
    isHit: () => random() < profile.accuracy,
    events,
    state: emptyState(),
  };
}

type Learner = ReturnType<typeof newLearner>;

// The part of estimateLessonMs that isn't answers: LESSON_BASE_MS + items × LESSON_ITEM_MS.
function lessonIntroMs(lesson: Lesson, progress: ProgressState): number {
  const items = lesson.items.filter((item) => !item.removed).length;
  return Math.round(estimateLessonMs(lesson, progress) - items * 2 * secPerReview(progress) * 1000);
}

// A session controller of a kind on the simulated clock. It stamps events like
// useProgress does, except that a rating of Easy is stored as Good.
function controllerFor(l: Learner, kind: "lesson" | "review"): SessionController {
  const profileHash = hash32(l.profile.name);
  return createSessionController({
    content: l.content,
    progress: l.state,
    kind: { kind },
    now: () => l.clock.ms,
    offsetMin: () => OFFSET_MIN,
    record: (input) => {
      const graded =
        input.kind === "answer" && input.data.rating === RATING.easy
          ? { ...input, data: { ...input.data, rating: RATING.good } }
          : input;
      const id = eventId(l.clock.ms, l.events.length, profileHash);
      const event: ProgressEvent = { ...graded, id, at: l.clock.ms, offsetMin: OFFSET_MIN };
      l.events.push(event);
      return event;
    },
  });
}

type Tally = Pick<DayRecord, "reviews" | "answers">;

// One card: the profile's seconds pass, then a right or a wrong answer.
function answer(l: Learner, c: SessionController, card: CardActivity, tally: Tally): void {
  const item = l.items.get(card.id);
  if (!item) throw new Error(`no item for card ${card.id}`);
  const isHit = l.isHit();
  if (c.progress().cards[card.id]?.state === "review") tally.reviews += 1;
  tally.answers += 1;
  l.clock.ms += l.profile.secPerAnswer * 1000;
  const typed = isHit ? answersFor(item, card.mode)[0] : WRONG_ANSWER;
  const { result } = c.answerCard(typed ?? "");
  if (result !== (isHit ? "ok" : "wrong")) throw new Error(`${card.id} graded ${result}`);
  c.next();
}

// Does the activity on screen the way the session UI would, on the simulated clock.
function perform(l: Learner, c: SessionController, activity: Activity, tally: Tally): void {
  const answerMs = l.profile.secPerAnswer * 1000;
  if (activity.kind === "card") {
    answer(l, c, activity, tally);
    return;
  }
  switch (activity.kind) {
    case "lesson": {
      l.clock.ms += lessonIntroMs(activity.lesson, c.progress());
      c.completeLesson();
      return;
    }
    case "sound": {
      for (let i = 0; i < TRIALS; i++) {
        l.clock.ms += answerMs;
        c.pickSound(l.isHit());
      }
      c.completeSound();
      return;
    }
    case "dialogue": {
      const { questions } = activity.dialogue;
      l.clock.ms += questions.length * answerMs;
      if (questions.length > 0) c.completeDialogue(questions.filter(() => l.isHit()).length);
      else c.next();
    }
  }
}

// Plays a session to its end; the learner's state moves on to where it ended. Returns its lessons.
function run(l: Learner, c: SessionController, tally: Tally): readonly string[] {
  for (let a = c.current(); a; a = c.current()) perform(l, c, a, tally);
  l.state = c.progress();
  return c.session().lessons;
}

// ok, "ok overdue" (the lesson floor), finished, "gate ready/need" or "load projected/cap".
function statusText(l: Learner): string {
  const status = lessonStatus(l.content, l.state, l.clock.ms, OFFSET_MIN);
  if (status.ok) return status.overdue ? "ok overdue" : "ok";
  if (status.reason === "gate") return `gate ${status.ready}/${status.need}`;
  return status.reason === "load" ? `load ${status.projected}/${status.cap}` : "finished";
}

// One calendar day: the numbers at 19:00, then one session unless it is a day
// off. The fields are the columns of the day table, in print order.
function simulateDay(l: Learner, dayIndex: number) {
  const startMs = START_MS + dayIndex * DAY_MS;
  l.clock.ms = startMs;
  const practised = l.profile.schedule === "daily" || !DAYS_OFF.includes(dayIndex % 7);
  const atStart = {
    day: dayIndex + 1,
    practised,
    // Cards due today or earlier (the first day of dueForecast).
    due: dueForecast(l.content, l.state, startMs, OFFSET_MIN, 1)[0] ?? 0,
    statusAtStart: statusText(l),
    secPerReview: secPerReview(l.state),
    dailyCapacity: dailyCapacity(l.state, startMs, OFFSET_MIN),
  };
  // Answers on cards that were in review state when answered, and all answers.
  const tally = { reviews: 0, answers: 0 };
  // The review home offers when cards are due (one batch), then the new lesson if one may start.
  const review = practised ? controllerFor(l, "review") : null;
  if (review?.session().dueAtStart) run(l, review, tally);
  const hasLesson = practised && lessonStatus(l.content, l.state, l.clock.ms, OFFSET_MIN).ok;
  const lessonIds: readonly string[] = hasLesson ? run(l, controllerFor(l, "lesson"), tally) : [];
  const practiceMs = l.state.days[dayKey(startMs, OFFSET_MIN)]?.practiceMs ?? 0;
  return {
    ...atStart,
    statusAtEnd: statusText(l),
    ...tally,
    lessonsStarted: lessonIds.length,
    lessonIds: lessonIds.join(",") || "-",
    lessonsRemaining: allLessons(l.content).length - Object.keys(l.state.lessons).length,
    minutes: Math.round(practiceMs / (MINUTE_MS / 10)) / 10,
  };
}

export type DayRecord = ReturnType<typeof simulateDay>;

// The days, the event log and the state of one learner, and what secPerReview
// and dailyCapacity say after the last day.
export function simulate(profile: Profile, content: Content, days = DAYS) {
  const l = newLearner(profile, content);
  return {
    profile,
    // Runs the days first: the fields below read the learner after the last one.
    days: Array.from({ length: days }, (_, dayIndex) => simulateDay(l, dayIndex)),
    events: l.events,
    state: l.state,
    secPerReview: secPerReview(l.state),
    dailyCapacity: dailyCapacity(l.state, l.clock.ms, OFFSET_MIN),
  };
}

type Simulation = ReturnType<typeof simulate>;
type Row = Readonly<Record<string, string | number | boolean>>;

// The rows' field names as a header, then their values, in left-aligned columns.
function table(rows: readonly Row[]): string[] {
  const cells = [Object.keys(rows[0] ?? {}), ...rows.map((row) => Object.values(row).map(String))];
  const width = (i: number): number => Math.max(...cells.map((row) => row[i]?.length ?? 0));
  return cells.map((row) =>
    row
      .map((cell, i) => cell.padEnd(width(i)))
      .join("  ")
      .trimEnd(),
  );
}

function inputLines(content: Content): string[] {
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
    `length: ${WEEKS} weeks (${DAYS} days); per practised day a review when cards are due (one batch), then a new lesson when one may start; no leftovers`,
    `accuracy: ${ACCURACIES.join(", ")} % · seconds per answer: ${speeds.join(", ")}`,
    "schedules: daily = every day; gaps = Saturday and Sunday off every week",
    "answer: data.ms = seconds per answer × 1000, and the clock moves on by the same",
    `lesson intro: LESSON_BASE_MS + items × LESSON_ITEM_MS = ${baseMs} ms + items × ${itemMs} ms`,
    `sound pick: seconds per answer, ${TRIALS} picks a drill · dialogue question: seconds per answer`,
    "grades: hit = ok, rated Good (Hard for a tile answer after a fallback), never Easy;",
    "  miss = wrong, rated Again; tiles or typing as the reducer's inputMode says;",
    "  sound picks and dialogue questions are right with the same accuracy",
    `content: ${content.units.length} units, ${lessons.length} lessons, ${live.length} items`,
    `gap: longest run of calendar days without a new lesson while lessons remain (days off count); starved = more than ${STARVED_AFTER_DAYS}`,
  ];
}

// One row of the summary table; the fields are its columns.
function summaryRow(sim: Simulation, later: number): Row {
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
    longestGap: longestLessonGap(sim.days),
    earlyMissed: earlyMissed(sim.days, later),
    starved: isStarved(sim.days) ? "yes" : "no",
    gateDays: blocked("gate"),
    loadDays: blocked("load"),
    okDays: blocked("ok"),
    maxDue: Math.max(...sim.days.map((d) => d.due)),
    reviewsPerDay: (sum(practised.map((d) => d.reviews)) / practised.length).toFixed(1),
    secPerReview: sim.secPerReview,
    dailyCapacity: sim.dailyCapacity,
  };
}

function main(): void {
  const content = contentSchema.parse(generated);
  const sims = profiles().map((profile) => simulate(profile, content));
  const later = content.units.filter((u) => u.unit > EARLY_UNITS).flatMap((u) => u.lessons).length;
  const lines = inputLines(content);
  if (!process.argv.includes("--summary")) {
    lines.push(
      "",
      "== Days ==",
      "At 19:00, before the session: due (cards due today or earlier, any state), statusAtStart",
      "(lessonStatus: ok, ok overdue, gate ready/need, load projected/cap, finished), secPerReview, dailyCapacity.",
      "After it: statusAtEnd, reviews (answers on cards in review state), answers (all), lessonsStarted,",
      "lessonIds, lessonsRemaining, minutes practised that day.",
      ...sims.flatMap((sim) => ["", `== ${sim.profile.name} ==`, ...table(sim.days)]),
    );
  }
  lines.push(
    "",
    "== Summary ==",
    "lessonsStarted = in the whole run. longestGap = days in a row without a new lesson while",
    "lessons remain. earlyMissed = practised days without a new lesson while lessons of units 1 to 3",
    "remain. gateDays, loadDays, okDays = practised days without a new lesson while lessons",
    "remain, by lessonStatus at session start. maxDue = most cards due at a session start.",
    "reviewsPerDay = mean per practised day. secPerReview, dailyCapacity = after the last day.",
    ...table(sims.map((sim) => summaryRow(sim, later))),
  );
  console.log(lines.join("\n"));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
