import { describe, expect, it } from "vitest";
import { z } from "zod";

import type { Rating } from "@/contracts/events";
import type { SrsCard } from "@/contracts/progress";
import * as oldFsrsUntyped from "@/domain/__fixtures__/old-fsrs.mjs";
import reviewLogJson from "@/domain/__fixtures__/review-log.json";
import { addDaysKey, dayKey, daysBetween } from "@/domain/days";
import { newCard, retrievability, review } from "@/domain/srs";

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
  // progress.json has 127 log entries; 6 are sound-drill results with no
  // rating, so only the 121 answers were kept.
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

// The old app ran in Tallinn and read the runtime's zone. The log has no
// offsets, so each answer gets the offset Tallinn had at that instant, in
// minutes east of UTC like on events: 120 in winter (EET), 180 in summer (EEST).
const tallinnZone = new Intl.DateTimeFormat("en-US", {
  timeZone: "Europe/Tallinn",
  timeZoneName: "longOffset",
});
function tallinnOffset(atMs: number): number {
  const name = tallinnZone.formatToParts(atMs).find((part) => part.type === "timeZoneName")!.value;
  const [, sign, hours, minutes] = /^GMT([+-])(\d{2}):(\d{2})$/.exec(name)!;
  return (sign === "-" ? -1 : 1) * (Number(hours) * 60 + Number(minutes));
}
const tallinnDayKey = (atMs: number): string => dayKey(atMs, tallinnOffset(atMs));
// The old app's rule: each time at its own local offset.
const tallinnDaysBetween = (fromMs: number, toMs: number): number =>
  daysBetween(fromMs, tallinnOffset(fromMs), toMs, tallinnOffset(toMs));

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
  const old = oldFsrs.scheduler({ fuzz: false, elapsedDays: tallinnDaysBetween });
  const cards = new Map<string, { card: SrsCard; oldCard: OldCard }>();
  return reviewLogSchema.parse(reviewLogJson).map(({ t, id, g }, index) => {
    const prev = cards.get(id) ?? { card: newCard(), oldCard: oldFsrs.newCard() };
    const next = {
      card: review(prev.card, g as Rating, t, tallinnOffset(t), `${id}@${t}`),
      oldCard: old.review(prev.oldCard, g, t),
    };
    cards.set(id, next);
    return { index, id, atMs: t, lastMs: prev.card.lastReviewAtMs, ...next };
  });
}
const rows = replay();

// Due time minus review time: minutes for learning steps, days for intervals
// the old app would fuzz (2.5 days or more). Days are not rounded, so a due
// time off by hours shows up as a fraction and fails the pinned list.
type Interval = { oldMin: number; newMin: number } | { oldDays: number; newDays: number };
type Mismatch = { index: number; id: string } & Interval;

function mismatch({ index, id, atMs, card, oldCard }: Row): Mismatch {
  const [oldMs, newMs] = [oldCard.due! - atMs, card.dueAtMs! - atMs];
  if (oldMs < 2.5 * DAY) return { index, id, oldMin: oldMs / MIN, newMin: newMs / MIN };
  return { index, id, oldDays: oldMs / DAY, newDays: newMs / DAY };
}

const HARD_STEP_0 = "Hard on learning step 0: old (1 + 10) / 2 = 5.5 min, ts-fsrs rounds to 6";
const HARD_STEP_1 = "Hard on learning step 1: old repeats the step (10 min), ts-fsrs uses 6";
// The old scheduler runs with fuzz off; the wrapper's fuzz is seeded `${id}@${t}`.
const FUZZ = "fuzz";

// Every answer whose due time differs from the old scheduler, to the ms. The
// learning-step rules are pinned one by one in srs.test.ts. Elapsed days follow
// the old app's calendar-day rule, so nothing is pinned for it; the synthetic
// tests at the end cover the times where it matters.
const PINNED: (Mismatch & { cause: string })[] = [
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
  { index: 114, id: "u01-5-01", oldDays: 7, newDays: 6, cause: FUZZ },
  { index: 115, id: "u01-5-02", oldDays: 7, newDays: 6, cause: FUZZ },
  { index: 117, id: "u01-5-06", oldDays: 7, newDays: 5, cause: FUZZ },
];

describe("replay of the old review log", () => {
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

  it("gives the same due time except for the pinned learning-step and fuzz answers", () => {
    const mismatches = rows.filter(({ card, oldCard }) => card.dueAtMs !== oldCard.due);
    expect(mismatches.map(mismatch)).toEqual(PINNED.map(({ cause: _cause, ...m }) => m));
  });

  // The window uses the wrapper's elapsed days (daysBetween).
  it("keeps every fuzzed interval in whole days inside ts-fsrs's fuzz window", () => {
    const fuzzed = rows.filter(({ atMs, oldCard }) => oldCard.due! - atMs >= 2.5 * DAY);
    expect(fuzzed.length).toBeGreaterThan(0);
    for (const { atMs, lastMs, card, oldCard } of fuzzed) {
      const newDays = (card.dueAtMs! - atMs) / DAY;
      const elapsed = lastMs === null ? 0 : tallinnDaysBetween(lastMs, atMs);
      const [min, max] = fuzzRange((oldCard.due! - atMs) / DAY, elapsed);
      expect(Number.isInteger(newDays)).toBe(true);
      expect(newDays).toBeGreaterThanOrEqual(min);
      expect(newDays).toBeLessThanOrEqual(max);
    }
  });
});

// Synthetic reviews at times where ts-fsrs's UTC days and the old app's local
// 4 am days disagree. The wrapper must follow the old app (daysBetween).
describe("elapsed days are local calendar days with a 4 am rollover", () => {
  const old = oldFsrs.scheduler({ fuzz: false, elapsedDays: tallinnDaysBetween });
  // What the old app would do with ts-fsrs's own rule, to show the times matter.
  const oldUtc = oldFsrs.scheduler({
    fuzz: false,
    elapsedDays: (fromMs, toMs) => Math.floor(toMs / DAY) - Math.floor(fromMs / DAY),
  });
  const utc = (iso: string): number => Date.parse(`${iso}Z`);
  const utcDate = (atMs: number): string => new Date(atMs).toISOString().slice(0, 10);
  const seed = "answer-1";

  interface Pair {
    card: SrsCard;
    oldCard: OldCard;
  }
  const both = (pair: Pair, rating: Rating, atMs: number): Pair => ({
    card: review(pair.card, rating, atMs, tallinnOffset(atMs), seed),
    oldCard: old.review(pair.oldCard, rating, atMs),
  });
  // Good twice, 10 minutes apart: a review card last reviewed at atMs.
  const graduatedAt = (atMs: number): Pair =>
    both(both({ card: newCard(), oldCard: oldFsrs.newCard() }, 3, atMs - 10 * MIN), 3, atMs);
  function expectMatchesOld({ card, oldCard }: Pair): void {
    expect(card.state).toBe(oldCard.state);
    expect(card.step).toBe(oldCard.step);
    expect(card.stabilityDays).toBeCloseTo(oldCard.S!, 6);
    expect(card.difficulty).toBeCloseTo(oldCard.D!, 6);
    expect(card.dueAtMs).toBe(oldCard.due);
    expect(card.lastReviewAtMs).toBe(oldCard.last);
  }

  // Tallinn is UTC+2 in winter: 22:00 local is 20:00Z, 03:30 is 01:30Z.
  const evening = utc("2026-01-12T20:00:00");
  const night = utc("2026-01-13T01:30:00");

  it("treats 22:00 and 03:30 the next night as the same day", () => {
    expect(utcDate(night)).not.toBe(utcDate(evening));
    expect(tallinnDaysBetween(evening, night)).toBe(0);
    const graduated = graduatedAt(evening);
    const pair = both(graduated, 1, night);
    const [w17, w18, w19] = [oldFsrs.W[17]!, oldFsrs.W[18]!, oldFsrs.W[19]!];
    const s = graduated.card.stabilityDays!;
    expect(pair.card.stabilityDays).toBeCloseTo(s * Math.exp(w17 * (w18 - 2)) * s ** -w19, 7);
    expectMatchesOld(pair);
    expect(pair.card.stabilityDays).not.toBeCloseTo(
      oldUtc.review(graduated.oldCard, 1, night).S!,
      3,
    );
  });

  it("treats 03:30 and 20:00 on the same date as a day apart", () => {
    const early = night;
    const late = utc("2026-01-13T18:00:00");
    expect(utcDate(late)).toBe(utcDate(early));
    expect(tallinnDaysBetween(early, late)).toBe(1);
    const graduated = graduatedAt(early);
    const pair = both(graduated, 3, late);
    expectMatchesOld(pair);
    expect(pair.card.stabilityDays).not.toBeCloseTo(
      oldUtc.review(graduated.oldCard, 3, late).S!,
      3,
    );
  });

  it("counts days in day keys across the spring DST change (29 March 2026)", () => {
    // 10:00 EET on 28 March, then 10:00 EEST on 30 March: 47 real hours.
    const before = utc("2026-03-28T08:00:00");
    const after = utc("2026-03-30T07:00:00");
    expect(Math.floor((after - before) / DAY)).toBe(1);
    expect(tallinnDaysBetween(before, after)).toBe(2);
    const graduated = graduatedAt(before);
    const intervalDays = (graduated.card.dueAtMs! - before) / DAY;
    expect(tallinnDaysBetween(before, graduated.card.dueAtMs!)).toBe(intervalDays);
    const pair = both(graduated, 3, after);
    expectMatchesOld(pair);
    const nextIntervalDays = (pair.card.dueAtMs! - after) / DAY;
    expect(tallinnDaysBetween(after, pair.card.dueAtMs!)).toBe(nextIntervalDays);
  });

  it("reads each answer at its own offset across the autumn DST change (25 October 2026)", () => {
    // 10:00 EEST (180) on 24 October, then 10:00 EET (120) on 26 October.
    const before = utc("2026-10-24T07:00:00");
    const after = utc("2026-10-26T08:00:00");
    expect([tallinnOffset(before), tallinnOffset(after)]).toEqual([180, 120]);
    expect(daysBetween(before, 180, after, 120)).toBe(2);
    const graduated = graduatedAt(before);
    expectMatchesOld(graduated);
    expect(dayKey(graduated.card.dueAtMs!, 120)).toBe(
      addDaysKey("2026-10-24", (graduated.card.dueAtMs! - before) / DAY),
    );
    const pair = both(graduated, 3, after);
    expectMatchesOld(pair);
    expect(dayKey(pair.card.dueAtMs!, 120)).toBe(
      addDaysKey("2026-10-26", (pair.card.dueAtMs! - after) / DAY),
    );
  });

  // The card keeps no offset, so review reads the last review at the new
  // answer's offset. Only a last review between 04:00 and 05:00 EEST, answered
  // again after the switch, lands a day earlier than the old app counted.
  it("reads the last review at the new answer's offset", () => {
    const last = utc("2026-10-24T01:30:00"); // 04:30 EEST, 03:30 read as EET
    const next = utc("2026-10-25T08:00:00"); // 10:00 EET
    expect(daysBetween(last, 180, next, 120)).toBe(1);
    expect(daysBetween(last, 120, next, 120)).toBe(2);
    const oldAtNewOffset = oldFsrs.scheduler({
      fuzz: false,
      elapsedDays: (fromMs, toMs) => daysBetween(fromMs, 120, toMs, 120),
    });
    const graduated = graduatedAt(last);
    const card = review(graduated.card, 3, next, 120, seed);
    const expected = oldAtNewOffset.review(graduated.oldCard, 3, next);
    expect(card.stabilityDays).toBeCloseTo(expected.S!, 6);
    expect(card.stabilityDays).not.toBeCloseTo(old.review(graduated.oldCard, 3, next).S!, 3);
  });

  it("keeps learning steps in exact minutes across the 4 am rollover", () => {
    const at = utc("2026-01-13T01:55:00"); // 03:55 local
    const step = both({ card: newCard(), oldCard: oldFsrs.newCard() }, 3, at);
    expect((step.card.dueAtMs! - at) / MIN).toBe(10);
    expect(tallinnDayKey(step.card.dueAtMs!)).not.toBe(tallinnDayKey(at));
    expectMatchesOld(step);
    const again = both(step, 1, at + 5 * MIN);
    expect((again.card.dueAtMs! - (at + 5 * MIN)) / MIN).toBe(1);
    expectMatchesOld(again);
    expectMatchesOld(both(step, 3, step.card.dueAtMs!));
  });

  const tallinnRetrievability = (card: SrsCard, atMs: number): number =>
    retrievability(card, atMs, tallinnOffset(atMs));

  it("gives retrievability 1 at 03:30 the night after a 22:00 review", () => {
    const { card, oldCard } = graduatedAt(evening);
    expect(tallinnRetrievability(card, night)).toBe(1);
    expect(tallinnRetrievability(card, night)).toBe(tallinnRetrievability(card, evening));
    expect(tallinnRetrievability(card, night)).toBeCloseTo(old.retrievability(oldCard, night), 7);
    const nextEvening = evening + DAY;
    expect(tallinnRetrievability(card, nextEvening)).toBeLessThan(1);
    expect(tallinnRetrievability(card, nextEvening)).toBeCloseTo(
      old.retrievability(oldCard, nextEvening),
      7,
    );
  });

  it("treats a review on a day before the last review as same day", () => {
    const pair = both(graduatedAt(evening), 1, evening - 2 * DAY);
    expect(pair.card.lastReviewAtMs).toBe(evening - 2 * DAY);
    expectMatchesOld(pair);
  });
});
