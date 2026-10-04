import type { ProgressPageProps } from "@/components/progress/progress-page";
import type {
  StreakView,
  UnitTestView,
  UnitView,
  WeakSkill,
} from "@/components/progress/progress-types";
import type { Content } from "@/contracts/content";
import type { ProgressState } from "@/contracts/progress";
import { addDaysKey, dayKey, dayNumber } from "@/domain/days";
import { hasPetal, streak, tagStats, testStatus, unitStatus, weakest } from "@/domain/stats";

import { petalsThisWeek } from "../_learner/home-stats";
import { testIntroHref } from "../session/test-intro";

const MINUTE_MS = 60_000;
const DAYS_A_WEEK = 7;
const PETALS = 7;
const WEEKS_SHOWN = 4;
const WEAK_SKILLS_SHOWN = 3;
const EXAMPLES_SHOWN = 2;
const PERCENT = 100;
// 1970-01-01 was a Thursday: (day number + 3) % 7 counts from Monday = 0.
const EPOCH_WEEKDAY_SHIFT = 3;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

type ProgressData = Omit<
  ProgressPageProps,
  "backHref" | "todayHref" | "progressHref" | "privacyHref" | "deleteHref"
>;

type Scores = Readonly<Record<number, number>>;

const mondayOf = (today: string): string =>
  addDaysKey(today, -((dayNumber(today) + EPOCH_WEEKDAY_SHIFT) % DAYS_A_WEEK));

const practised = (progress: ProgressState, key: string): number =>
  progress.days[key]?.practiceMs ?? 0;

// Days with a petal in the week that starts on `monday`, 0 to 7.
function weekPetals(progress: ProgressState, monday: string): number {
  let n = 0;
  for (let i = 0; i < DAYS_A_WEEK; i++) if (hasPetal(progress.days[addDaysKey(monday, i)])) n++;
  return n;
}

// The longest run of consecutive days with a petal on record.
function longestStreak(progress: ProgressState): number {
  const numbers = Object.keys(progress.days)
    .filter((k) => hasPetal(progress.days[k]))
    .map(dayNumber)
    .sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  numbers.forEach((n, i) => {
    run = i > 0 && n === (numbers[i - 1] ?? 0) + 1 ? run + 1 : 1;
    best = Math.max(best, run);
  });
  return best;
}

const weekLabel = (monday: string): string =>
  `${MONTHS[Number(monday.slice(5, 7)) - 1] ?? ""} ${String(Number(monday.slice(8, 10)))}`;

function streakView(progress: ProgressState, nowMs: number, offsetMin: number): StreakView {
  const today = dayKey(nowMs, offsetMin);
  const monday = mondayOf(today);
  const longest = longestStreak(progress);
  // A learner with no practice yet gets the empty state, which has no weeks.
  const weeks = longest
    ? Array.from({ length: WEEKS_SHOWN }, (_, i) => {
        const start = addDaysKey(monday, -DAYS_A_WEEK * (WEEKS_SHOWN - 1 - i));
        const isNow = i === WEEKS_SHOWN - 1;
        return {
          label: isNow ? "This week" : weekLabel(start),
          petals: weekPetals(progress, start),
        };
      })
    : [];
  return {
    days: streak(progress, nowMs, offsetMin),
    longest,
    petalsThisWeek: petalsThisWeek(progress, nowMs, offsetMin),
    weeks,
  };
}

function weakSkills(
  content: Content,
  progress: ProgressState,
  nowMs: number,
  offsetMin: number,
): WeakSkill[] {
  const stats = weakest(tagStats(content, progress, nowMs, offsetMin)).slice(0, WEAK_SKILLS_SHOWN);
  const items = content.units.flatMap((u) => u.lessons.flatMap((l) => l.items));
  return stats.map((s) => ({
    name: s.label,
    examples: items
      .filter((i) => !i.removed && i.tags.includes(s.tag) && progress.cards[i.id])
      .slice(0, EXAMPLES_SHOWN)
      .map((i) => i.et)
      .join(", "),
    strength: s.accuracy,
  }));
}

// The "Unit test" row of a unit whose lessons are all introduced: offered (the
// gate, not tried today), passed, or tried today and failed.
function testRow(
  unit: number,
  progress: ProgressState,
  tests: ReturnType<typeof testStatus>,
  scores: Scores,
): UnitTestView | undefined {
  if (progress.tests[String(unit)]?.passed) {
    const score = scores[unit];
    return score === undefined ? { state: "passed" } : { state: "passed", score };
  }
  if (tests.gate?.unit !== unit) return undefined;
  return tests.gate.today
    ? { state: "tomorrow" }
    : { state: "offered", href: testIntroHref(unit, "gate", "progress") };
}

// The lowest unit before `unit` in the curriculum whose test isn't passed, as
// lessonStatus finds it; none for the first unit (P19).
function heldBy(content: Content, progress: ProgressState, unit: number): number | undefined {
  const at = content.units.findIndex((u) => u.unit === unit);
  return content.units.slice(0, at).find((u) => !progress.tests[String(u.unit)]?.passed)?.unit;
}

// A solid unit is done. Any other unit is active when every unit before it has
// a passed test, or one of its lessons is started (P19); the rest are locked
// behind the lowest earlier unit whose test isn't passed, as on home.
function unitViews(
  content: Content,
  progress: ProgressState,
  nowMs: number,
  offsetMin: number,
  scores: Scores,
): UnitView[] {
  const tests = testStatus(content, progress, nowMs, offsetMin);
  return content.units.map((u) => {
    const status = unitStatus(content, progress, u.unit);
    const lessons = u.lessons.map((l) => ({
      id: l.id,
      title: l.title,
      learned: progress.lessons[l.id] !== undefined,
    }));
    const test =
      lessons.length > 0 && lessons.every((l) => l.learned)
        ? testRow(u.unit, progress, tests, scores)
        : undefined;
    const extra = {
      ...(progress.tests[String(u.unit)]?.passed ? { passed: true } : {}),
      ...(test ? { test } : {}),
      ...(tests.outFor(u.unit) ? { testOutHref: testIntroHref(u.unit, "out", "progress") } : {}),
    };
    const base = { number: u.unit, name: u.title, lessons, ...extra };
    if (status.solid) return { ...base, state: "done" };
    const started = lessons.some((l) => l.learned);
    const held = heldBy(content, progress, u.unit);
    if (started || held === undefined) {
      const pct = status.items ? (status.ready / status.items) * PERCENT : 0;
      const petals = Math.min(PETALS, Math.max(1, Math.round((pct / PERCENT) * PETALS)));
      return { ...base, state: "active", steadyPct: pct, petals };
    }
    return {
      ...base,
      state: "locked",
      unlockHint: `Opens after the unit ${String(held)} test`,
    };
  });
}

/** Everything the progress page shows, from the replayed state. `scores` maps a passed unit to its passing score, halves allowed. */
export function progressView(
  content: Content,
  progress: ProgressState,
  nowMs: number,
  offsetMin: number,
  scores: Scores = {},
): ProgressData {
  const units = unitViews(content, progress, nowMs, offsetMin, scores);
  const monday = mondayOf(dayKey(nowMs, offsetMin));
  let weekMs = 0;
  for (let i = 0; i < DAYS_A_WEEK; i++) weekMs += practised(progress, addDaysKey(monday, i));
  const live = new Set(
    content.units.flatMap((u) =>
      u.lessons.flatMap((l) => l.items.filter((i) => !i.removed).map((i) => i.id)),
    ),
  );
  return {
    streak: streakView(progress, nowMs, offsetMin),
    phrasesLearned: Object.keys(progress.cards).filter((id) => live.has(id)).length,
    unitsDone: units.filter((u) => u.state === "done").length,
    minutesThisWeek: Math.round(weekMs / MINUTE_MS),
    weakSkills: weakSkills(content, progress, nowMs, offsetMin),
    units,
  };
}
