import type { Ref } from "react";

import { StreakFlower } from "@/components/kit/streak-flower";

export interface SummaryStreakProps {
  streakDays: number;
  petalsThisWeek: number;
  /** The wrapper around the flower, for the bud flight to aim at. */
  flowerRef?: Ref<HTMLSpanElement>;
  /** Where the flight aims. Kept apart from `flowerRef` so both can be set. */
  aimRef?: Ref<HTMLSpanElement>;
  /** Set when the bud flies in: `landed` picks yesterday's or today's state, `pop` pops the count. */
  flight?: { landed: boolean; pop: boolean };
}

/** Streak row: the flower with today's petal blooming, and what it means. */
export function SummaryStreak({
  streakDays,
  petalsThisWeek,
  flowerRef,
  aimRef,
  flight,
}: SummaryStreakProps) {
  const before = flight !== undefined && !flight.landed;
  const petals = before ? petalsThisWeek - 1 : petalsThisWeek;
  const days = before ? streakDays - 1 : streakDays;
  const left = 7 - petalsThisWeek;
  const note = before
    ? "Here comes today's petal."
    : left > 0
      ? `Today's petal. ${String(left)} more for a full week.`
      : "Täis nädal! A whole week, a whole flower.";
  return (
    <div className="flex items-center justify-center gap-3">
      <span ref={flowerRef} className="inline-flex">
        <span ref={aimRef} className="inline-flex">
          <StreakFlower
            filled={petals}
            bloomIndex={before ? undefined : petalsThisWeek - 1}
            size={56}
          />
        </span>
      </span>
      <p className="m-0 text-left">
        <b className="block text-lg">
          {flight ? (
            <span
              data-days=""
              className={flight.pop ? "animate-badge-pop inline-block" : undefined}
            >
              {days}
            </span>
          ) : (
            days
          )}
          -day streak
        </b>
        <span className="text-ink-2 text-sm">{note}</span>
      </p>
    </div>
  );
}
