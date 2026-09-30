"use client";

import { useCountUp } from "@/components/summary/use-count-up";

export interface SummaryStatProps {
  value: number;
  label: string;
}

/** One cell of the stats row. The ticking number is hidden from screen readers. */
export function SummaryStat({ value, label }: SummaryStatProps) {
  const shown = useCountUp(value);
  return (
    <div className="border-paper-2 grid px-1 py-3 not-first:border-l-2">
      <b aria-hidden="true" className="text-xl font-bold">
        {shown}
      </b>
      <span className="sr-only">{value}</span>
      <span className="text-ink-2 text-xs">{label}</span>
    </div>
  );
}
