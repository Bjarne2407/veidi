"use client";

import { cn } from "cn";

import { FlowerPetals } from "@/components/kit/flower-petals";
import { useReducedMotion } from "@/components/kit/use-reduced-motion";

interface StreakFlowerProps {
  /** Petals filled this week, 0 to 7. Out-of-range values are clamped. */
  filled: number;
  /** Index of the petal that blooms once on mount (today's petal), 900 ms. */
  bloomIndex?: number | undefined;
  size?: number;
  className?: string;
}

/** One petal per day this week. Filled petals are brand, empty ones an outline. */
export function StreakFlower({ filled, bloomIndex, size = 40, className }: StreakFlowerProps) {
  const reduced = useReducedMotion();
  const n = Math.min(7, Math.max(0, Math.round(filled)));
  return (
    <svg
      viewBox="0 0 40 40"
      width={size}
      height={size}
      role="img"
      aria-label={`${String(n)} of 7 petals`}
      className={cn("overflow-visible", className)}
    >
      <FlowerPetals
        cx={20}
        cy={20}
        r={8.5}
        filled={n}
        centerClass="fill-ink"
        bloomIndex={reduced ? undefined : bloomIndex}
      />
    </svg>
  );
}
