import { cn } from "cn";

import { FlowerPetals } from "@/components/kit/flower-petals";

interface StreakFlowerProps {
  /** Petals filled this week, 0 to 7. Out-of-range values are clamped. */
  filled: number;
  size?: number;
  className?: string;
}

/** One petal per day this week. Filled petals are brand, empty ones an outline. */
export function StreakFlower({ filled, size = 40, className }: StreakFlowerProps) {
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
      <FlowerPetals cx={20} cy={20} r={8.5} filled={n} centerClass="fill-ink" />
    </svg>
  );
}
