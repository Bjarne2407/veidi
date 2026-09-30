import { cn } from "cn";

import { FlowerPetals } from "@/components/kit/flower-petals";

interface StreakBadgeProps {
  /** Current streak in days. */
  days: number;
  /** Petals filled this week, 0 to 7. Comes from the stats, not from `days`. */
  petals: number;
  className?: string;
}

/** Pill with a small flower and the day count. Round 5 `.streak-mini`. */
export function StreakBadge({ days, petals, className }: StreakBadgeProps) {
  return (
    <span
      role="img"
      aria-label={`${String(days)}-day streak`}
      className={cn(
        "bg-paper-2 text-ink inline-flex items-center gap-1 rounded-pill py-1 pr-3.5 pl-1.5 font-bold",
        className,
      )}
    >
      <svg
        viewBox="0 0 40 40"
        width={28}
        height={28}
        aria-hidden="true"
        className="overflow-visible"
      >
        <FlowerPetals
          cx={20}
          cy={20}
          r={8.5}
          filled={Math.min(7, Math.max(0, Math.round(petals)))}
          centerClass="fill-ink"
        />
      </svg>
      {days}
    </span>
  );
}
