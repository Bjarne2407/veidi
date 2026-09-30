import { afterAll, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import type { Rating } from "@/contracts/events";
import type { SrsCard } from "@/contracts/progress";
import { daysBetween } from "@/domain/days";
import * as oldFsrsUntyped from "@/domain/fixtures/old-fsrs.mjs";
import reviewLogJson from "@/domain/fixtures/review-log.json";
import { newCard, review } from "@/domain/srs";

// The old scheduler is untyped JS; this is the part the tests use.
interface OldCard {
  state: "learning" | "review" | "relearning";
  step: number | null;
  S: number | null;
  D: number | null;
  due: number | null;
  last: number | null;
}
interface OldFsrs {
  W: number[];
  newCard: () => OldCard;
  scheduler: (options?: {
    fuzz?: boolean;
    elapsedDays?: (fromMs: number, toMs: number) => number;
  }) => {
    review: (card: OldCard, g: number, nowMs: number) => OldCard;
    retrievability: (card: OldCard, nowMs: number) => number;
  };
}
const oldFsrs = oldFsrsUntyped as unknown as OldFsrs;

// Answers from the old app's progress.json, reduced to what a replay needs.
const reviewLogSchema = z.array(
  z.strictObject({
    t: z.int().positive(),
    id: z.string().min(1),
    mode: z.enum(["dictate", "produce"]),
    g: z.int().min(1).max(4),
  }),
);

describe("fixtures", () => {
  it("loads the old review log as 121 answers in time order", () => {
    const log = reviewLogSchema.parse(reviewLogJson);
    expect(log).toHaveLength(121);
    for (let i = 1; i < log.length; i++) {
      expect(log[i]!.t).toBeGreaterThanOrEqual(log[i - 1]!.t);
    }
  });

  it("loads the old scheduler and reviews a new card", () => {
    const t0 = reviewLogSchema.parse(reviewLogJson)[0]!.t;
    const card = oldFsrs.scheduler({ fuzz: false }).review(oldFsrs.newCard(), 3, t0);
    expect(["learning", "review"]).toContain(card.state);
    expect(card.S).toEqual(expect.any(Number));
    expect(card.D).toEqual(expect.any(Number));
    expect(card.last).toBe(t0);
  });
});

const MIN = 60_000;
const DAY = 86_400_000;

// daysBetween reads the runtime's local zone; the old app ran in Tallinn.
// Stubbed at load time because the replay below runs then.
vi.stubEnv("TZ", "Europe/Tallinn");
afterAll(() => {
  vi.unstubAllEnvs();
});

// ts-fsrs's elapsed days (dateDiffInDays): UTC calendar days.
const utcDaysBetween = (fromMs: number, toMs: number): number =>
  Math.floor(toMs / DAY) - Math.floor(fromMs / DAY);

// ts-fsrs's fuzz window (get_fuzz_range), rewritten here because tests may not
// import ts-fsrs. Same as in srs.test.ts; test files can't share helpers.
function fuzzRange(days: number, elapsedDays: number): [min: number, max: number] {
  const band = (from: number, to: number, factor: number): number =>
    factor * Math.max(Math.min(days, to) - from, 0);
  const delta = 1 + band(2.5, 7, 0.15) + band(7, 20, 0.1) + band(20, Infinity, 0.05);
  const max = Math.round(days + delta);
  let min = Math.max(2, Math.round(days - delta));
  if (days > elapsedDays) min = Math.max(min, elapsedDays + 1);
  return [Math.min(min, max), max];
}

// One answer replayed through both schedulers. Each item's card is replayed on
// its own. The old scheduler runs with fuzz off; the wrapper can't turn fuzz
// off, so it is seeded per answer (the log has no event ids) and its long
// intervals are checked against the fuzz window instead.
interface Row {
  index: number;
  id: string;
  atMs: number;
  // Previous review of the same item, null for the first answer.
  lastMs: number | null;
  card: SrsCard;
  oldCard: OldCard;
}

function replay(): Row[] {
  const old = oldFsrs.scheduler({ fuzz: false, elapsedDays: daysBetween });
  const cards = new Map<string, { card: SrsCard; oldCard: OldCard }>();
  return reviewLogSchema.parse(reviewLogJson).map(({ t, id, g }, index) => {
    const prev = cards.get(id) ?? { card: newCard(), oldCard: oldFsrs.newCard() };
    const next = {
      card: review(prev.card, g as Rating, t, `${id}@${t}`),
      oldCard: old.review(prev.oldCard, g, t),
    };
    cards.set(id, next);
    return { index, id, atMs: t, lastMs: prev.card.lastReviewAtMs, ...next };
  });
}
const rows = replay();

// Due time minus review time, in minutes, so learning steps read naturally.
interface IntervalMismatch {
  index: number;
  id: string;
  oldMin: number;
  newMin: number;
}

// An interval matches if it is equal, or, for intervals the old app would
// fuzz (2.5 days or more), if it lies inside ts-fsrs's fuzz window around the
// old fuzz-off interval. The window uses the wrapper's elapsed days.
function intervalMatches({ atMs, lastMs, card, oldCard }: Row): boolean {
  const oldDays = (oldCard.due! - atMs) / DAY;
  const newDays = (card.dueAtMs! - atMs) / DAY;
  if (oldDays < 2.5) return newDays === oldDays;
  const [min, max] = fuzzRange(oldDays, lastMs === null ? 0 : utcDaysBetween(lastMs, atMs));
  return newDays >= min && newDays <= max;
}

const HARD_STEP_0 = "Hard on learning step 0: old (1 + 10) / 2 = 5.5 min, ts-fsrs rounds to 6";
const HARD_STEP_1 = "Hard on learning step 1: old repeats the step (10 min), ts-fsrs uses 6";

// Every answer whose interval differs from the old scheduler. All are ts-fsrs
// learning-step rules (pinned one by one in srs.test.ts), under 5 minutes each.
// The calendar-day rule never triggers on this log: see the test below.
const PINNED: (IntervalMismatch & { cause: string })[] = [
  { index: 1, id: "d01-05", oldMin: 5.5, newMin: 6, cause: HARD_STEP_0 },
  { index: 6, id: "d01-04", oldMin: 5.5, newMin: 6, cause: HARD_STEP_0 },
  { index: 22, id: "u01-2-03", oldMin: 5.5, newMin: 6, cause: HARD_STEP_0 },
  { index: 27, id: "u01-2-05", oldMin: 5.5, newMin: 6, cause: HARD_STEP_0 },
  { index: 41, id: "u01-3-04", oldMin: 5.5, newMin: 6, cause: HARD_STEP_0 },
  { index: 42, id: "u01-3-05", oldMin: 5.5, newMin: 6, cause: HARD_STEP_0 },
  { index: 50, id: "u01-3-06", oldMin: 5.5, newMin: 6, cause: HARD_STEP_0 },
  { index: 63, id: "u01-3-03", oldMin: 10, newMin: 6, cause: HARD_STEP_1 },
  { index: 67, id: "u01-3-07", oldMin: 5.5, newMin: 6, cause: HARD_STEP_0 },
  { index: 85, id: "u01-3-01", oldMin: 5.5, newMin: 6, cause: HARD_STEP_0 },
  { index: 88, id: "u01-3-09", oldMin: 5.5, newMin: 6, cause: HARD_STEP_0 },
  { index: 108, id: "u01-3-06", oldMin: 10, newMin: 6, cause: HARD_STEP_1 },
  { index: 110, id: "u01-3-07", oldMin: 10, newMin: 6, cause: HARD_STEP_1 },
];

describe("replay of the old review log", () => {
  it("counts the same elapsed days as the old app on every answer", () => {
    // Every answer falls between 08:00 and 14:00 UTC (11:00 to 17:00 in
    // Tallinn), so UTC days and local days with a 4 am rollover agree.
    for (const { atMs, lastMs } of rows) {
      if (lastMs === null) continue;
      expect(utcDaysBetween(lastMs, atMs)).toBe(daysBetween(lastMs, atMs));
    }
  });

  it("gives the same state and learning step on every answer", () => {
    for (const { card, oldCard } of rows) {
      expect(card.state).toBe(oldCard.state);
      expect(card.step).toBe(oldCard.step);
    }
  });

  // ts-fsrs rounds S and D to 8 decimals at each step; the old scheduler does
  // not. The drift stays below 1e-7 on this log.
  it("gives the same stability and difficulty within 1e-6 on every answer", () => {
    for (const { card, oldCard } of rows) {
      expect(Math.abs(card.stabilityDays! - oldCard.S!)).toBeLessThanOrEqual(1e-6);
      expect(Math.abs(card.difficulty! - oldCard.D!)).toBeLessThanOrEqual(1e-6);
    }
  });

  it("gives the same interval except for the pinned learning-step Hard answers", () => {
    const mismatches = rows
      .filter((row) => !intervalMatches(row))
      .map(({ index, id, atMs, card, oldCard }) => ({
        index,
        id,
        oldMin: (oldCard.due! - atMs) / MIN,
        newMin: (card.dueAtMs! - atMs) / MIN,
      }));
    expect(mismatches).toEqual(PINNED.map(({ cause: _cause, ...mismatch }) => mismatch));
  });

  it("checks some fuzzed intervals against the window, and fuzz moves some", () => {
    const fuzzed = rows.filter(({ atMs, oldCard }) => oldCard.due! - atMs >= 2.5 * DAY);
    expect(fuzzed.length).toBeGreaterThan(0);
    expect(fuzzed.some(({ card, oldCard }) => card.dueAtMs !== oldCard.due)).toBe(true);
  });
});
