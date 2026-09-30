import type { Ref } from "react";

import { StreakFlower } from "@/components/kit/streak-flower";

export interface SummaryStreakProps {
  streakDays: number;
  petalsThisWeek: number;
  /** The wrapper around the flower, for the bud flight to aim at. */
  flowerRef?: Ref<HTMLSpanElement>;
}

/** Streak row: the flower with today's petal blooming, and what it means. */
export function SummaryStreak({ streakDays, petalsThisWeek, flowerRef }: SummaryStreakProps) {
  const left = 7 - petalsThisWeek;
  return (
    <div className="flex items-center justify-center gap-3">
      <span ref={flowerRef} className="inline-flex">
        <StreakFlower filled={petalsThisWeek} bloomIndex={petalsThisWeek - 1} size={56} />
      </span>
      <p className="m-0 text-left">
        <b className="block text-lg">{streakDays}-day streak</b>
        <span className="text-ink-2 text-sm">
          {left > 0 ? `Today's petal. ${String(left)} more for a full week.` : "Today's petal."}
        </span>
      </p>
    </div>
  );
}
