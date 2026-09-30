"use client";

import { useEffect, useState } from "react";

import { useReducedMotion } from "@/components/kit/use-reduced-motion";

export const COUNT_UP_MS = 900;

/** Ease-out cubic, 0 at 0 and 1 at 1. Round 5 `1 - (1 - k)^3`. */
export function easeOutCubic(k: number): number {
  return 1 - Math.pow(1 - k, 3);
}

/** The number shown `elapsedMs` into a count-up to `target`. */
export function countAt(target: number, elapsedMs: number): number {
  const k = Math.min(1, Math.max(0, elapsedMs / COUNT_UP_MS));
  return Math.round(target * easeOutCubic(k));
}

/** Counts from 0 to `target` once on mount. Reduced motion shows `target` at once. */
export function useCountUp(target: number): number {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(0);

  useEffect(() => {
    if (reduced) return;
    let raf = 0;
    let start: number | null = null;
    const step = (t: number) => {
      start ??= t;
      const elapsed = t - start;
      setShown(countAt(target, elapsed));
      if (elapsed < COUNT_UP_MS) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
    };
  }, [reduced, target]);

  return reduced ? target : shown;
}
