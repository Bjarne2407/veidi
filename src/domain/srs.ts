// FSRS-6 behind a thin interface, so nothing else sees ts-fsrs types
// (decision A10). Interface frozen in plan 00; plan 01 implements it.
//
// Settings match the old app's fsrs.mjs: its 21 weights, learning steps 1 and
// 10 min, relearning 10 min, maximum interval 36500 days. Known differences
// from the old scheduler, all ts-fsrs by design and pinned in the tests: Hard
// on learning step 0 is 6 min (old 5.5), Hard on step 1 is 6 min (old 10), and
// review intervals keep Good >= Hard + 1 and Easy >= Good + 1 days (a same-day
// Good gives 3 days where the old app gave 2).
//
// Fuzz is on and seeded from the answer event id, so replaying the log gives
// the same intervals every time. ts-fsrs only fuzzes day intervals of 2.5 days
// or more (like the old app); learning steps and 1 or 2 day intervals never
// move. Fuzz changes only the due time: stability and difficulty come from the
// actual review times, never from the seed.
//
// Elapsed days are local calendar days with a 4 am rollover (daysBetween), as
// in the old app: a review at 21:00 and one at 08:00 the next morning are a
// day apart, and one at 01:30 still counts as the previous day. "Local" is the
// UTC offset passed in (decision A15), never the runtime's zone, so every
// device replays a log to the same days. The card keeps no offset, so the last
// review is read at the current call's offset too: the answer's own offset in
// review, the device's current one in retrievability. The two only differ
// after a DST switch or a trip, by at most a day for a review near 4 am.
// ts-fsrs only counts UTC calendar days (dateDiffInDays in its init) and takes
// no elapsed-day function, so the wrapper hands it day-aligned times instead
// of real ones: noon UTC on the date of the review's local 4 am day. The UTC
// day difference of two such times is exactly daysBetween. The due time
// ts-fsrs returns is then shifted back onto the real review time, so learning
// steps stay exact minutes and day intervals exact multiples of 24 h from the
// real review, like the old app's `now + ms`. A review whose day is before the
// last review's (never happens in a sorted replay) counts as same day, as in
// the old app.
import {
  type Card,
  type FSRS,
  fsrs,
  GenSeedStrategyWithCardId,
  type Grade,
  Rating as FsrsRating,
  State,
  StrategyMode,
} from "ts-fsrs";

import { DEFAULT_RETENTION } from "@/contracts/api";
import type { Rating } from "@/contracts/events";
import type { SrsCard } from "@/contracts/progress";
import { dayKey, dayNumber, daysBetween } from "@/domain/days";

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
// Retention is a free float setting, so the cache is dropped when it grows past
// a handful of values instead of keeping every one ever seen.
const MAX_CACHED_SCHEDULERS = 4;
const schedulers = new Map<number, FSRS>();

// The seed rides on the input card, so one cached instance serves every call.
// ts-fsrs's own card-id strategy turns it into `${seed}${reps}`; reps is always
// 1 here (0 in, plus this review), so each seed maps to one fixed fuzz value.
const SEED_FIELD = "seed";

function scheduler(retention: number): FSRS {
  let instance = schedulers.get(retention);
  if (!instance) {
    instance = fsrs({
      request_retention: retention,
      maximum_interval: MAXIMUM_INTERVAL_DAYS,
      w: WEIGHTS,
      enable_fuzz: true,
      enable_short_term: true,
      learning_steps: LEARNING_STEPS,
      relearning_steps: RELEARNING_STEPS,
    }).useStrategy(StrategyMode.SEED, GenSeedStrategyWithCardId(SEED_FIELD));
    if (schedulers.size >= MAX_CACHED_SCHEDULERS) schedulers.clear();
    schedulers.set(retention, instance);
  }
  return instance;
}

const DAY_MS = 86_400_000;
const NOON_MS = DAY_MS / 2;

// The one place ms become Dates: noon UTC on the date of atMs's local 4 am
// day at offsetMin, so ts-fsrs's UTC day count equals daysBetween (see the header).
const toFsrsTime = (atMs: number, offsetMin: number): Date =>
  new Date(dayNumber(dayKey(atMs, offsetMin)) * DAY_MS + NOON_MS);

const FSRS_STATE = {
  learning: State.Learning,
  review: State.Review,
  relearning: State.Relearning,
} as const;

// reps, lapses and elapsed_days only feed ts-fsrs's fuzz seed and its review
// log. The review log is unused and the seed strategy above relies on reps
// being fixed, so zeros are right. A last review after atMs is clamped to atMs,
// so ts-fsrs sees no time elapsed instead of throwing on a negative day count.
function toFsrsCard(card: SrsCard, atMs: number, offsetMin: number): Card {
  const hasMemory = card.stabilityDays !== null && card.difficulty !== null;
  const lastReviewMs = card.lastReviewAtMs === null ? null : Math.min(card.lastReviewAtMs, atMs);
  return {
    due: toFsrsTime(card.dueAtMs ?? atMs, offsetMin),
    stability: card.stabilityDays ?? 0,
    difficulty: card.difficulty ?? 0,
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- still required by ts-fsrs 5's Card type; drops with the 6.0 upgrade
    elapsed_days: 0,
    scheduled_days: 0,
    learning_steps: card.step ?? 0,
    reps: 0,
    lapses: 0,
    state: hasMemory ? FSRS_STATE[card.state] : State.New,
    ...(lastReviewMs !== null && { last_review: toFsrsTime(lastReviewMs, offsetMin) }),
  };
}

function fromFsrsCard(card: Card, atMs: number, offsetMin: number): SrsCard {
  // ts-fsrs schedules from the aligned time; keep the difference, drop the alignment.
  const dueAtMs = atMs + (card.due.getTime() - toFsrsTime(atMs, offsetMin).getTime());
  switch (card.state) {
    case State.Learning:
    case State.Relearning: {
      return {
        state: card.state === State.Learning ? "learning" : "relearning",
        step: card.learning_steps,
        stabilityDays: card.stability,
        difficulty: card.difficulty,
        dueAtMs,
        lastReviewAtMs: atMs,
      };
    }
    case State.Review: {
      return {
        state: "review",
        step: null,
        stabilityDays: card.stability,
        difficulty: card.difficulty,
        dueAtMs,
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

// The card after a review at atMs, offsetMin being the answer event's UTC
// offset. seed (the answer event id) makes fuzz deterministic, so replaying the
// log always gives the same intervals.
export function review(
  card: SrsCard,
  rating: Rating,
  atMs: number,
  offsetMin: number,
  seed: string,
  retention: number = DEFAULT_RETENTION,
): SrsCard {
  // Event ids are never empty; an empty seed would make every answer fuzz alike.
  if (seed === "") throw new Error("review needs the answer event id as seed");
  const input: Card & { [SEED_FIELD]: string } = {
    ...toFsrsCard(card, atMs, offsetMin),
    [SEED_FIELD]: seed,
  };
  const next = scheduler(retention).next(input, toFsrsTime(atMs, offsetMin), GRADES[rating]);
  return fromFsrsCard(next.card, atMs, offsetMin);
}

// Probability of recall at atMs, 0 for a card never reviewed. offsetMin is the
// device's current UTC offset. Uses the same elapsed-day rule and forgetting
// curve as review, so the two agree.
export function retrievability(card: SrsCard, atMs: number, offsetMin: number): number {
  if (card.stabilityDays === null || card.lastReviewAtMs === null) return 0;
  return scheduler(DEFAULT_RETENTION).forgetting_curve(
    Math.max(0, daysBetween(card.lastReviewAtMs, offsetMin, atMs, offsetMin)),
    card.stabilityDays,
  );
}
