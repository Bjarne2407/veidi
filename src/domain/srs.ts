// FSRS-6 behind a thin interface, so nothing else sees ts-fsrs types
// (decision A10). Interface frozen in plan 00; plan 01 implements it.
//
// Settings match the old app's fsrs.mjs: its 21 weights, learning steps 1 and
// 10 min, relearning 10 min, maximum interval 36500 days. Fuzz is off until
// step 4 seeds it from the event id. Known differences from the old scheduler
// are pinned in srs.test.ts.
import {
  type Card,
  dateDiffInDays,
  type FSRS,
  fsrs,
  type Grade,
  Rating as FsrsRating,
  State,
} from "ts-fsrs";

import { DEFAULT_RETENTION } from "@/contracts/api";
import type { Rating } from "@/contracts/events";
import type { SrsCard } from "@/contracts/progress";

// Weights of the old scheduler (learn-estonian/app/fsrs.mjs `W`).
const WEIGHTS = [
  0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796, 1.4835,
  0.0614, 0.2629, 1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542,
] as const;
const LEARNING_STEPS = ["1m", "10m"] as const;
const RELEARNING_STEPS = ["10m"] as const;
const MAXIMUM_INTERVAL_DAYS = 36_500;

const GRADES: Record<Rating, Grade> = {
  1: FsrsRating.Again,
  2: FsrsRating.Hard,
  3: FsrsRating.Good,
  4: FsrsRating.Easy,
};

// Replay calls review thousands of times, so build one instance per retention.
const schedulers = new Map<number, FSRS>();

function scheduler(retention: number): FSRS {
  let instance = schedulers.get(retention);
  if (!instance) {
    instance = fsrs({
      request_retention: retention,
      maximum_interval: MAXIMUM_INTERVAL_DAYS,
      w: WEIGHTS,
      enable_fuzz: false,
      enable_short_term: true,
      learning_steps: LEARNING_STEPS,
      relearning_steps: RELEARNING_STEPS,
    });
    schedulers.set(retention, instance);
  }
  return instance;
}

// The one place ms become Dates. ts-fsrs counts elapsed days as UTC calendar
// days (dateDiffInDays); plan 01 step 5/6 decides how the 4 am local rollover
// fits in, and this is where it would go.
const toDate = (atMs: number): Date => new Date(atMs);

function elapsedDays(fromMs: number, toMs: number): number {
  return Math.max(0, dateDiffInDays(toDate(fromMs), toDate(toMs)));
}

const FSRS_STATE = {
  learning: State.Learning,
  review: State.Review,
  relearning: State.Relearning,
} as const;

// reps, lapses and elapsed_days only feed ts-fsrs's default fuzz seed and its
// review log, neither of which the wrapper uses, so zeros are fine.
function toFsrsCard(card: SrsCard, atMs: number): Card {
  const hasMemory = card.stabilityDays !== null && card.difficulty !== null;
  return {
    due: toDate(card.dueAtMs ?? atMs),
    stability: card.stabilityDays ?? 0,
    difficulty: card.difficulty ?? 0,
    elapsed_days: 0,
    scheduled_days: 0,
    learning_steps: card.step ?? 0,
    reps: 0,
    lapses: 0,
    state: hasMemory ? FSRS_STATE[card.state] : State.New,
    ...(card.lastReviewAtMs !== null && { last_review: toDate(card.lastReviewAtMs) }),
  };
}

function fromFsrsCard(card: Card, atMs: number): SrsCard {
  switch (card.state) {
    case State.Learning:
    case State.Relearning: {
      return {
        state: card.state === State.Learning ? "learning" : "relearning",
        step: card.learning_steps,
        stabilityDays: card.stability,
        difficulty: card.difficulty,
        dueAtMs: card.due.getTime(),
        lastReviewAtMs: atMs,
      };
    }
    case State.Review: {
      return {
        state: "review",
        step: null,
        stabilityDays: card.stability,
        difficulty: card.difficulty,
        dueAtMs: card.due.getTime(),
        lastReviewAtMs: atMs,
      };
    }
    case State.New: {
      throw new Error("ts-fsrs returned a new card after a review");
    }
  }
}

// A brand-new card: learning, step 0, no memory state yet.
export function newCard(): SrsCard {
  return {
    state: "learning",
    step: 0,
    stabilityDays: null,
    difficulty: null,
    dueAtMs: null,
    lastReviewAtMs: null,
  };
}

// The card after a review at atMs. seed (the answer event id) makes fuzz
// deterministic, so replaying the log always gives the same intervals.
export function review(
  card: SrsCard,
  rating: Rating,
  atMs: number,
  _seed: string,
  retention: number = DEFAULT_RETENTION,
): SrsCard {
  const next = scheduler(retention).next(toFsrsCard(card, atMs), toDate(atMs), GRADES[rating]);
  return fromFsrsCard(next.card, atMs);
}

// Probability of recall at atMs, 0 for a card never reviewed. Uses the same
// elapsed-day rule and forgetting curve as review, so the two agree.
export function retrievability(card: SrsCard, atMs: number): number {
  if (card.stabilityDays === null || card.lastReviewAtMs === null) return 0;
  return scheduler(DEFAULT_RETENTION).forgetting_curve(
    elapsedDays(card.lastReviewAtMs, atMs),
    card.stabilityDays,
  );
}
