import { describe, expect, it } from "vitest";

import type { Rating } from "@/contracts/events";
import { type SrsCard, srsCardSchema } from "@/contracts/progress";
import * as oldFsrsUntyped from "@/domain/__fixtures__/old-fsrs.mjs";
import { daysBetween } from "@/domain/days";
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

const MIN = 60_000;
const DAY = 86_400_000;
// 10:00 in Tallinn. Times where UTC days and 4 am local days disagree are
// tested in srs.parity.test.ts.
const T0 = Date.parse("2026-01-12T08:00:00Z");
// Fuzz is on, but this seed happens to land every fuzzed interval before the
// fuzz tests on its fuzz-off value, so due times still equal the old
// scheduler's (fuzz off). Another seed would move intervals of 2.5+ days.
const SEED = "answer-1";

// Every time here is in winter, read at Tallinn's winter offset (minutes east
// of UTC, as on events); the old app ran in Tallinn.
const EET = 120;
const old = oldFsrs.scheduler({
  fuzz: false,
  elapsedDays: (fromMs, toMs) => daysBetween(fromMs, EET, toMs, EET),
});

// A card reviewed through both schedulers with the same ratings and times.
interface Pair {
  card: SrsCard;
  oldCard: OldCard;
}
const start: Pair = { card: newCard(), oldCard: oldFsrs.newCard() };
function both(pair: Pair, rating: Rating, atMs: number): Pair {
  return {
    card: review(pair.card, rating, atMs, EET, SEED),
    oldCard: old.review(pair.oldCard, rating, atMs),
  };
}

const minutesUntilDue = (card: SrsCard): number => (card.dueAtMs! - card.lastReviewAtMs!) / MIN;
const daysUntilDue = (card: SrsCard): number => (card.dueAtMs! - card.lastReviewAtMs!) / DAY;

// ts-fsrs's fuzz window (get_fuzz_range), rewritten here because tests may not
// import ts-fsrs. Same bands as the old app's fuzzDays.
function fuzzRange(days: number, elapsedDays: number): [min: number, max: number] {
  const band = (from: number, to: number, factor: number): number =>
    factor * Math.max(Math.min(days, to) - from, 0);
  const delta = 1 + band(2.5, 7, 0.15) + band(7, 20, 0.1) + band(20, Infinity, 0.05);
  const max = Math.round(days + delta);
  let min = Math.max(2, Math.round(days - delta));
  if (days > elapsedDays) min = Math.max(min, elapsedDays + 1);
  return [Math.min(min, max), max];
}

// ts-fsrs rounds S and D to 8 decimals at each step; the old scheduler does
// not. Over a few reviews that drifts by about 1e-7, hence 1e-6 (the plan's
// parity tolerance).
function expectMemoryMatchesOld({ card, oldCard }: Pair): void {
  expect(card.stabilityDays).toBeCloseTo(oldCard.S!, 6);
  expect(card.difficulty).toBeCloseTo(oldCard.D!, 6);
}
function expectMatchesOld(pair: Pair): void {
  expectMemoryMatchesOld(pair);
  expect(pair.card.state).toBe(pair.oldCard.state);
  expect(pair.card.step).toBe(pair.oldCard.step);
  expect(pair.card.dueAtMs).toBe(pair.oldCard.due);
  expect(pair.card.lastReviewAtMs).toBe(pair.oldCard.last);
}

// Learning step 1 (after Good), then graduated to review 10 minutes later.
const onStep1 = both(start, 3, T0);
const graduated = both(onStep1, 3, T0 + 10 * MIN);
// Lapsed the next day: relearning step 0.
const lapsed = both(graduated, 1, T0 + DAY);

describe("newCard", () => {
  it("is learning on step 0 with no memory and no due time", () => {
    expect(newCard()).toEqual({
      state: "learning",
      step: 0,
      stabilityDays: null,
      difficulty: null,
      dueAtMs: null,
      lastReviewAtMs: null,
    });
  });
});

describe("review of a new card", () => {
  it("Good moves to learning step 1, due in 10 minutes", () => {
    expect(onStep1.card).toMatchObject({ state: "learning", step: 1, lastReviewAtMs: T0 });
    expect(minutesUntilDue(onStep1.card)).toBe(10);
    expectMatchesOld(onStep1);
  });

  it("Again stays on step 0, due in 1 minute", () => {
    const pair = both(start, 1, T0);
    expect(pair.card).toMatchObject({ state: "learning", step: 0 });
    expect(minutesUntilDue(pair.card)).toBe(1);
    expectMatchesOld(pair);
  });

  it("Hard stays on step 0, due in 6 minutes", () => {
    const pair = both(start, 2, T0);
    expect(pair.card).toMatchObject({ state: "learning", step: 0 });
    // Differs from the old scheduler: old gives (1 + 10) / 2 = 5.5 min,
    // ts-fsrs rounds the step to whole minutes (Math.round(5.5) = 6).
    expect(minutesUntilDue(pair.card)).toBe(6);
    expect(minutesUntilDue({ ...pair.card, dueAtMs: pair.oldCard.due })).toBe(5.5);
    expectMemoryMatchesOld(pair);
  });

  it("Easy graduates straight to review with an interval of at least a day", () => {
    const pair = both(start, 4, T0);
    expect(pair.card).toMatchObject({ state: "review", step: null });
    expect(daysUntilDue(pair.card)).toBe(8);
    expectMatchesOld(pair);
  });
});

describe("review in learning", () => {
  it("Good on the last step graduates to review", () => {
    expect(graduated.card).toMatchObject({ state: "review", step: null });
    expect(daysUntilDue(graduated.card)).toBe(2);
    expectMatchesOld(graduated);
  });

  it("Again goes back to step 0, due in 1 minute", () => {
    const pair = both(onStep1, 1, T0 + 10 * MIN);
    expect(pair.card).toMatchObject({ state: "learning", step: 0 });
    expect(minutesUntilDue(pair.card)).toBe(1);
    expectMatchesOld(pair);
  });

  it("Hard on step 1 stays there, due in 6 minutes", () => {
    const pair = both(onStep1, 2, T0 + 10 * MIN);
    expect(pair.card).toMatchObject({ state: "learning", step: 1 });
    // Differs from the old scheduler: old repeats the current step (10 min),
    // ts-fsrs always uses the step-0 Hard delay, round((1 + 10) / 2) = 6 min.
    expect(minutesUntilDue(pair.card)).toBe(6);
    expect(minutesUntilDue({ ...pair.card, dueAtMs: pair.oldCard.due })).toBe(10);
    expectMemoryMatchesOld(pair);
  });
});

describe("review in review state", () => {
  it("Good the next day grows stability and the interval", () => {
    const pair = both(graduated, 3, T0 + DAY);
    expect(pair.card).toMatchObject({ state: "review", step: null });
    expect(pair.card.stabilityDays!).toBeGreaterThan(graduated.card.stabilityDays!);
    expect(daysUntilDue(pair.card)).toBe(7);
    expectMatchesOld(pair);
  });

  it.each([
    [2, 5],
    [4, 12],
  ] as const)("rating %i the next day is due in %i days", (rating, days) => {
    const pair = both(graduated, rating, T0 + DAY);
    expect(daysUntilDue(pair.card)).toBe(days);
    expectMatchesOld(pair);
  });

  it("Again moves to relearning step 0, due in 10 minutes", () => {
    expect(lapsed.card).toMatchObject({ state: "relearning", step: 0 });
    expect(minutesUntilDue(lapsed.card)).toBe(10);
    expect(lapsed.card.stabilityDays!).toBeLessThan(graduated.card.stabilityDays!);
    expectMatchesOld(lapsed);
  });
});

describe("review in relearning", () => {
  const at = T0 + DAY + 10 * MIN;

  it("Good graduates back to review", () => {
    const pair = both(lapsed, 3, at);
    expect(pair.card).toMatchObject({ state: "review", step: null });
    expect(daysUntilDue(pair.card)).toBe(1);
    expectMatchesOld(pair);
  });

  it("Again stays on step 0, due in 10 minutes", () => {
    const pair = both(lapsed, 1, at);
    expect(pair.card).toMatchObject({ state: "relearning", step: 0 });
    expect(minutesUntilDue(pair.card)).toBe(10);
    expectMatchesOld(pair);
  });

  it("Hard stays on step 0, due in 15 minutes", () => {
    const pair = both(lapsed, 2, at);
    expect(pair.card).toMatchObject({ state: "relearning", step: 0 });
    expect(minutesUntilDue(pair.card)).toBe(15);
    expectMatchesOld(pair);
  });
});

describe("same-day review", () => {
  const sameDay = T0 + 60 * MIN;
  const [w17, w18, w19] = [oldFsrs.W[17]!, oldFsrs.W[18]!, oldFsrs.W[19]!];
  const shortTerm = (s: number, rating: Rating): number =>
    s * Math.exp(w17 * (rating - 3 + w18)) * s ** -w19;

  it("Again uses short-term stability, not the forgetting formula", () => {
    const s = graduated.card.stabilityDays!;
    const pair = both(graduated, 1, sameDay);
    expect(pair.card.stabilityDays).toBeCloseTo(shortTerm(s, 1), 7);
    expect(pair.card.stabilityDays).not.toBeCloseTo(lapsed.card.stabilityDays!, 3);
    expectMatchesOld(pair);
  });

  it("Again in learning on the same day uses short-term stability", () => {
    const pair = both(onStep1, 1, T0 + 10 * MIN);
    expect(pair.card.stabilityDays).toBeCloseTo(shortTerm(onStep1.card.stabilityDays!, 1), 7);
    expectMatchesOld(pair);
  });

  it("Good keeps stability and is due a day after Hard", () => {
    const good = both(graduated, 3, sameDay);
    const hard = both(graduated, 2, sameDay);
    expect(good.card.stabilityDays).toBe(graduated.card.stabilityDays);
    expectMemoryMatchesOld(good);
    // Differs from the old scheduler: both give Hard and Good 2 days from the
    // same stability, but ts-fsrs keeps Good at least one day past Hard (3).
    expect(daysUntilDue(hard.card)).toBe(2);
    expect(daysUntilDue(good.card)).toBe(3);
    expect(daysUntilDue({ ...good.card, dueAtMs: good.oldCard.due })).toBe(2);
  });
});

describe("retention", () => {
  it("a lower target retention gives a longer interval", () => {
    const at = T0 + DAY;
    const low = review(graduated.card, 3, at, EET, SEED, 0.8);
    const high = review(graduated.card, 3, at, EET, SEED, 0.95);
    expect(daysUntilDue(low)).toBeGreaterThan(daysUntilDue(high));
    expect(daysUntilDue(review(graduated.card, 3, at, EET, SEED, 0.8))).toBe(daysUntilDue(low));
  });

  it("gives the same result after many different retentions pass through", () => {
    const at = T0 + DAY;
    const before = review(graduated.card, 3, at, EET, SEED, 0.8);
    for (const retention of [0.81, 0.82, 0.83, 0.84, 0.85])
      review(graduated.card, 3, at, EET, SEED, retention);
    expect(review(graduated.card, 3, at, EET, SEED, 0.8)).toEqual(before);
  });
});

describe("retrievability", () => {
  it("is 0 for a card never reviewed", () => {
    expect(retrievability(newCard(), T0, EET)).toBe(0);
  });

  it("is 1 right after a review and falls day by day", () => {
    const card = graduated.card;
    const at = card.lastReviewAtMs!;
    const values = [0, 1, 3, 10].map((days) => retrievability(card, at + days * DAY, EET));
    expect(values[0]).toBe(1);
    for (let i = 1; i < values.length; i++) expect(values[i]!).toBeLessThan(values[i - 1]!);
    for (const [i, days] of [0, 1, 3, 10].entries()) {
      expect(values[i]).toBeCloseTo(old.retrievability(graduated.oldCard, at + days * DAY), 7);
    }
  });

  it("counts whole calendar days, not fractions", () => {
    const at = graduated.card.lastReviewAtMs!;
    expect(retrievability(graduated.card, at + 10 * 60 * MIN, EET)).toBe(1);
  });

  it("treats a time before the last review as no time elapsed", () => {
    const at = graduated.card.lastReviewAtMs!;
    expect(retrievability(graduated.card, at - 2 * DAY, EET)).toBe(1);
  });
});

describe("output", () => {
  it("always satisfies srsCardSchema", () => {
    const ratings: Rating[] = [1, 2, 3, 4];
    const starts = [newCard(), onStep1.card, graduated.card, lapsed.card];
    for (const card of starts) {
      for (const rating of ratings) {
        for (const atMs of [T0 + DAY + 20 * MIN, T0 + 4 * DAY]) {
          expect(() => srsCardSchema.parse(review(card, rating, atMs, EET, SEED))).not.toThrow();
        }
      }
    }
  });
});

describe("fuzz", () => {
  const seeds = Array.from({ length: 50 }, (_, i) => `answer-${i}`);
  // Good at each review pushes the fuzz-off interval past 20 days.
  const reviewedAt = T0 + 30 * DAY;
  const mature = both(both(both(graduated, 3, T0 + 2 * DAY), 3, T0 + 9 * DAY), 3, reviewedAt);
  const at = reviewedAt + 40 * DAY;

  it("gives the same card for the same card, rating, time and seed", () => {
    for (const card of [newCard(), onStep1.card, graduated.card, lapsed.card, mature.card]) {
      for (const rating of [1, 2, 3, 4] as const) {
        expect(review(card, rating, at, EET, "answer-7")).toEqual(
          review(card, rating, at, EET, "answer-7"),
        );
      }
    }
  });

  it("spreads long intervals across the fuzz window by seed, S and D unchanged", () => {
    const offDays = (old.review(mature.oldCard, 3, at).due! - at) / DAY;
    expect(offDays).toBeGreaterThan(20);
    const [min, max] = fuzzRange(offDays, 40);
    const cards = seeds.map((seed) => review(mature.card, 3, at, EET, seed));
    expect(new Set(cards.map(daysUntilDue)).size).toBeGreaterThan(1);
    for (const card of cards) {
      expect(daysUntilDue(card)).toBeGreaterThanOrEqual(min);
      expect(daysUntilDue(card)).toBeLessThanOrEqual(max);
      expect(card.stabilityDays).toBe(cards[0]!.stabilityDays);
      expect(card.difficulty).toBe(cards[0]!.difficulty);
    }
  });

  it("never moves learning steps or intervals under 2.5 days", () => {
    const cases = [
      [newCard(), 3, T0],
      [onStep1.card, 3, T0 + 10 * MIN],
      [lapsed.card, 1, T0 + DAY + 10 * MIN],
      [lapsed.card, 3, T0 + DAY + 10 * MIN],
      [graduated.card, 2, T0 + 60 * MIN],
    ] as const;
    for (const [card, rating, atMs] of cases) {
      expect(new Set(seeds.map((seed) => review(card, rating, atMs, EET, seed).dueAtMs)).size).toBe(
        1,
      );
    }
  });

  it("rejects an empty seed", () => {
    expect(() => review(mature.card, 3, at, EET, "")).toThrow("event id");
  });
});
