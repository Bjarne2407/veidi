// Backlog simulation (plan 29, step 3): synthetic learners practise for 12
// weeks through the real session controller, planner, reducer and SRS. Prints
// per profile and day what was due, what got reviewed, which lessons started
// and which unit tests were taken (plan 57), and per profile the longest run
// of days without a new lesson and how the unit tests went.
//   pnpm tsx scripts/simulate-learner.ts [--summary]
// Deterministic: the clock is arithmetic from START_MS, accuracy draws come
// from a PRNG seeded with SEED and the profile name, and event ids are built
// from the event time, a counter and the profile name.
import { pathToFileURL } from "node:url";

import { TRIALS } from "@/app/session/sound-trials";
import { createSessionController, type SessionController } from "@/client/session-controller";
import type { Activity, CardActivity } from "@/contracts/activity";
import { type Content, contentSchema } from "@/contracts/content";
import { type ProgressEvent, RATING } from "@/contracts/events";
import { dayKey } from "@/domain/days";
import { answersFor } from "@/domain/grading";
import type { SessionKind } from "@/domain/planner";
import { emptyState } from "@/domain/reducer";
import { dailyCapacity, dueForecast, lessonStatus, secPerReview, testStatus } from "@/domain/stats";
import { content as generated } from "@/generated/content";

import {
  ACCURACIES,
  ADVANCED,
  allLessons,
  type Attempt,
  DAYS,
  EAGER_DAY_MS,
  EARLY_DAYS,
  inputLines,
  lessonIntroMs,
  longestTestWait,
  MINUTE_MS,
  OFFSET_MIN,
  SEED,
  SPEEDS,
  START_MS,
  summaryRow,
  table,
} from "./simulate-learner-report";

const DAY_MS = 86_400_000;
// The gap schedule skips Saturday and Sunday (day index 5 and 6 of each week).
const DAYS_OFF: readonly number[] = [5, 6];
// Never within typo slack of an Estonian answer, so a miss always grades wrong.
const WRONG_ANSWER = "x";

const SCHEDULES = ["daily", "gaps"] as const;

// What a learner does on a practised day. steady: a review when cards are
// due, then the gate test when it is offered, else a new lesson when one may
// start. eager: lesson, gate test or review back to back while one is offered,
// up to 2 hours. test-out: on day 1 a test-out of every unit that offers one,
// then a review when cards are due, every day.
type Routine = "steady" | "eager" | "test-out";

export interface Profile {
  name: string;
  // Chance of a right answer, 0 to 1.
  accuracy: number;
  secPerAnswer: number;
  schedule: (typeof SCHEDULES)[number];
  routine: Routine;
}

// The 18 steady learners (every accuracy at every speed on both schedules),
// then the eager one and the one who tests out.
export function profiles(): Profile[] {
  const steady = ACCURACIES.flatMap((acc) =>
    Object.entries(SPEEDS).flatMap(([speed, secPerAnswer]) =>
      SCHEDULES.map((schedule) => ({
        name: `acc${acc}-${speed}-${schedule}`,
        accuracy: acc / 100,
        secPerAnswer,
        schedule,
        routine: "steady" as const,
      })),
    ),
  );
  return [
    ...steady,
    { name: "eager", ...ADVANCED, routine: "eager" },
    { name: "test-out", ...ADVANCED, routine: "test-out" },
  ];
}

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

function newLearner(profile: Profile, content: Content) {
  const random = prng(hash32(`${SEED}:${profile.name}`));
  const lessons = allLessons(content);
  const events: ProgressEvent[] = [];
  const attempts: Attempt[] = [];
  return {
    profile,
    content,
    items: new Map(lessons.flatMap((lesson) => lesson.items).map((item) => [item.id, item])),
    clock: { ms: START_MS },
    // True with the profile's accuracy.
    isHit: () => random() < profile.accuracy,
    events,
    attempts,
    state: emptyState(),
  };
}

type Learner = ReturnType<typeof newLearner>;

// A session controller of a kind on the simulated clock. It stamps events like
// useProgress does, except that a rating of Easy is stored as Good.
function controllerFor(l: Learner, kind: SessionKind): SessionController {
  const profileHash = hash32(l.profile.name);
  return createSessionController({
    content: l.content,
    progress: l.state,
    kind,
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

// What a day's sessions did: answers on cards in review state, all answers,
// the lessons started and the tests taken (g or o, unit, + passed or - failed).
interface Tally {
  reviews: number;
  answers: number;
  lessons: string[];
  tests: string[];
}

// One card: the profile's seconds pass, then a right or a wrong answer. No typos
// are modelled, so a test answer is never almost.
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

// Plays a session to its end; the learner's state moves on to where it ended.
// A finished test is kept as an attempt. False when the session logged nothing.
function run(l: Learner, kind: SessionKind, tally: Tally, day: number): boolean {
  const c = controllerFor(l, kind);
  for (let a = c.current(); a; a = c.current()) perform(l, c, a, tally);
  l.state = c.progress();
  tally.lessons.push(...c.session().lessons);
  if (kind.kind === "test" && c.events().some((e) => e.kind === "test")) {
    const passed = l.state.tests[String(kind.unit)]?.passed === true;
    l.attempts.push({ unit: kind.unit, day, passed });
    tally.tests.push(`${kind.mode === "out" ? "o" : "g"}${kind.unit}${passed ? "+" : "-"}`);
  }
  return c.events().length > 0;
}

// Whether home would offer a review: a fresh one has cards due at its start.
const isReviewDue = (l: Learner): boolean =>
  Boolean(controllerFor(l, { kind: "review" }).session().dueAtStart);

// The new work home would offer: the next lesson when one may start, else the
// gate test when it is offered (they never are both), else none.
function newWork(l: Learner): SessionKind | null {
  if (lessonStatus(l.content, l.state, l.clock.ms, OFFSET_MIN).ok) return { kind: "lesson" };
  const { gate } = testStatus(l.content, l.state, l.clock.ms, OFFSET_MIN);
  return gate && !gate.today ? { kind: "test", unit: gate.unit, mode: "gate" } : null;
}

// The eager learner's day: whatever home offers, back to back, until nothing
// is offered or the day's practice reaches EAGER_DAY_MS.
function eagerDay(l: Learner, day: number, tally: Tally): void {
  const today = dayKey(l.clock.ms, OFFSET_MIN);
  while ((l.state.days[today]?.practiceMs ?? 0) < EAGER_DAY_MS) {
    const kind = newWork(l) ?? (isReviewDue(l) ? { kind: "review" as const } : null);
    if (!kind || !run(l, kind, tally, day)) return;
  }
}

// The sessions of one practised day, by the profile's routine.
function practise(l: Learner, dayIndex: number, tally: Tally): void {
  const day = dayIndex + 1;
  const { routine } = l.profile;
  if (routine === "eager") {
    eagerDay(l, day, tally);
    return;
  }
  if (routine === "test-out" && dayIndex === 0) {
    for (const { unit } of l.content.units) {
      const status = testStatus(l.content, l.state, l.clock.ms, OFFSET_MIN);
      if (status.outFor(unit)) run(l, { kind: "test", unit, mode: "out" }, tally, day);
    }
  }
  if (isReviewDue(l)) run(l, { kind: "review" }, tally, day);
  const kind = routine === "steady" ? newWork(l) : null;
  if (kind) run(l, kind, tally, day);
}

// ok, "ok overdue" (the lesson floor), finished, "test unit" or "load projected/cap".
function statusText(l: Learner): string {
  const status = lessonStatus(l.content, l.state, l.clock.ms, OFFSET_MIN);
  if (status.ok) return status.overdue ? "ok overdue" : "ok";
  if (status.reason === "test") return `test ${status.unit}`;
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
  const tally: Tally = { reviews: 0, answers: 0, lessons: [], tests: [] };
  if (practised) practise(l, dayIndex, tally);
  const practiceMs = l.state.days[dayKey(startMs, OFFSET_MIN)]?.practiceMs ?? 0;
  return {
    ...atStart,
    statusAtEnd: statusText(l),
    reviews: tally.reviews,
    answers: tally.answers,
    lessonsStarted: tally.lessons.length,
    lessonIds: tally.lessons.join(",") || "-",
    tests: tally.tests.join(",") || "-",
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
    attempts: l.attempts,
    testWait: longestTestWait(content, l.state, dayKey(START_MS + (days - 1) * DAY_MS, OFFSET_MIN)),
    state: l.state,
    secPerReview: secPerReview(l.state),
    dailyCapacity: dailyCapacity(l.state, l.clock.ms, OFFSET_MIN),
  };
}

function main(): void {
  const content = contentSchema.parse(generated);
  const sims = profiles().map((profile) => simulate(profile, content));
  const lines = inputLines(content);
  if (!process.argv.includes("--summary")) {
    lines.push(
      "",
      "== Days ==",
      "At 19:00, before the session: due (cards due today or earlier, any state), statusAtStart",
      "(lessonStatus: ok, ok overdue, test unit, load projected/cap, finished), secPerReview, dailyCapacity.",
      "After the day's sessions: statusAtEnd, reviews (answers on cards in review state), answers (all),",
      "lessonsStarted, lessonIds, tests (g gate or o test-out, unit, + passed or - failed),",
      "lessonsRemaining (not introduced), minutes practised that day.",
      ...sims.flatMap((sim) => ["", `== ${sim.profile.name} ==`, ...table(sim.days)]),
    );
  }
  lines.push(
    "",
    "== Summary ==",
    "lessonsStarted = in lesson sessions, in the whole run. allLessonsDay = the day every lesson",
    "was introduced (by a lesson or a passed test-out). longestGap = days in a row without a new",
    "lesson while lessons remain. tests = unit tests taken. firstPass = units whose test passed",
    "the first time / units tested. failRun = most failed attempts in a row at one unit's test.",
    "testWait = most calendar days from a unit's last lesson to its passed test (to the last day",
    "while not passed). gateDays, loadDays, okDays = practised days without a new lesson while",
    "lessons remain, by lessonStatus at the day's start (gate: a test not passed). maxDue = most",
    `cards due at a day's start, maxDue30 = the same in the first ${EARLY_DAYS} days. reviewsPerDay =`,
    "mean per practised day. secPerReview, dailyCapacity = after the last day.",
    ...table(sims.map(summaryRow)),
  );
  console.log(lines.join("\n"));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
