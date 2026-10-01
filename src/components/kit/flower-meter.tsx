"use client";

import { cn } from "cn";
import { type Ref, useState } from "react";

import { FlowerPetals } from "@/components/kit/flower-petals";
import { useReducedMotion } from "@/components/kit/use-reduced-motion";

const PETALS = 7;

interface FlowerMeterProps {
  /** Session progress, 0 to 1. Out-of-range values are clamped. */
  progress: number;
  className?: string;
  /** The bud's svg, for the summary flight to start from. */
  budRef?: Ref<SVGSVGElement>;
}

/** Open petals for a progress. The epsilon keeps 3/7 * 7 (2.9999...) from rounding down. */
function openPetals(p: number) {
  return Math.floor(p * PETALS + 1e-9);
}

/** The session meter: a stem that grows with a 7-petal bud at its end. */
export function FlowerMeter({ progress, className, budRef }: FlowerMeterProps) {
  const reduced = useReducedMotion();
  const p = Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0;
  const open = openPetals(p);
  // Adjust state while rendering: remember the last count so only a rise blooms.
  const [seen, setSeen] = useState<{ open: number; bloom: number | undefined }>({
    open,
    bloom: undefined,
  });
  if (seen.open !== open) {
    setSeen({ open, bloom: open > seen.open ? open - 1 : undefined });
  }
  const label = `${String(open)} of ${String(PETALS)} petals`;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={1}
      aria-valuenow={p}
      aria-valuetext={label}
      className={cn("mx-auto flex w-full max-w-160 min-w-0 flex-1 items-center gap-1", className)}
    >
      <div className="bg-paper-3 h-[5px] flex-1 overflow-hidden rounded-full">
        <span
          data-stem=""
          className="bg-brand block h-full rounded-[inherit] transition-[width] duration-(--dur-slow) ease-(--ease-out)"
          style={{ width: `${String(p * 100)}%` }}
        />
      </div>
      <svg
        ref={budRef}
        viewBox="0 0 40 40"
        aria-hidden="true"
        className="size-[34px] flex-none overflow-visible"
      >
        <FlowerPetals
          cx={20}
          cy={20}
          r={8.5}
          filled={open}
          centerClass="fill-ink"
          bloomIndex={reduced ? undefined : seen.bloom}
        />
      </svg>
    </div>
  );
}
