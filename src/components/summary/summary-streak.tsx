import type { Ref } from "react";

import { StreakFlower } from "@/components/kit/streak-flower";

/**
 * Whether today's petal is in the numbers, and since when. `now`: this session took the day
 * over 3 minutes. `earlier`: it was already there. `none`: not yet, `minutesLeft` to go.
 */
export type PetalState =
  { kind: "now" } | { kind: "earlier" } | { kind: "none"; minutesLeft: number };

export interface SummaryStreakProps {
  /** Today's petal and day are included for `now` and `earlier`, left out for `none`. */
  streakDays: number;
  petalsThisWeek: number;
  petal: PetalState;
  /** The wrapper around the flower, for the bud flight to aim at. */
  flowerRef?: Ref<HTMLSpanElement>;
  /** Where the flight aims. Kept apart from `flowerRef` so both can be set. */
  aimRef?: Ref<HTMLSpanElement>;
  /** Only with `petal.kind === "now"`: `landed` picks yesterday's or today's state, `pop` pops the count. */
  flight?: { landed: boolean; pop: boolean };
}

function noteFor(petal: PetalState, before: boolean, left: number): string {
  if (before) return "Here comes today's petal.";
  if (petal.kind === "none") {
    const n = petal.minutesLeft;
    return `${String(n)} more ${n === 1 ? "minute" : "minutes"} for today's petal.`;
  }
  return left > 0
    ? `Today's petal. ${String(left)} more for a full week.`
    : "Täis nädal! A whole week, a whole flower.";
}

function DayCount({ days, flight }: { days: number; flight: { pop: boolean } | undefined }) {
  return (
    <b className="block text-lg">
      {flight ? (
        <span data-days="" className={flight.pop ? "animate-badge-pop inline-block" : undefined}>
          {days}
        </span>
      ) : (
        days
      )}
      -day streak
    </b>
  );
}

/** Streak row: the flower with today's petal blooming, and what it means. */
export function SummaryStreak({
  streakDays,
  petalsThisWeek,
  petal,
  flowerRef,
  aimRef,
  flight,
}: SummaryStreakProps) {
  const now = petal.kind === "now";
  const before = now && flight !== undefined && !flight.landed;
  const petals = before ? petalsThisWeek - 1 : petalsThisWeek;
  const days = before ? streakDays - 1 : streakDays;
  // A first-ever petal counts up from 0 during the flight, so the line stays then.
  const showCount = days > 0 || (now && flight !== undefined);
  const note = noteFor(petal, before, 7 - petalsThisWeek);
  return (
    <div className="flex items-center justify-center gap-3">
      <span ref={flowerRef} className="inline-flex">
        <span ref={aimRef} className="inline-flex">
          <StreakFlower
            filled={petals}
            bloomIndex={now && !before ? petalsThisWeek - 1 : undefined}
            size={56}
          />
        </span>
      </span>
      <p className="m-0 text-left">
        {showCount && <DayCount days={days} flight={flight && now ? flight : undefined} />}
        <span className="text-ink-2 text-sm">{note}</span>
      </p>
    </div>
  );
}
