"use client";

import { cn } from "cn";

import { useReducedMotion } from "@/components/kit/use-reduced-motion";

export type FeedbackState = "correct" | "almost" | "wrong";

// Round 5 icons: check, dash, cross.
const PATHS: Record<FeedbackState, string> = {
  correct: "M5 12.5l4.5 4.5L19 7.5",
  almost: "M6 12h12",
  wrong: "M7 7l10 10M17 7L7 17",
};

const COLOURS: Record<FeedbackState, string> = {
  correct: "bg-brand",
  almost: "bg-almost",
  wrong: "bg-wrong",
};

/** The round badge beside the feedback title. Pops in on mount. */
export function FeedbackBadge({ state, className }: { state: FeedbackState; className?: string }) {
  const reduced = useReducedMotion();
  return (
    <span
      data-state={state}
      aria-hidden="true"
      className={cn(
        "text-paper grid size-8 flex-none place-items-center rounded-full",
        COLOURS[state],
        !reduced && "animate-badge-pop",
        className,
      )}
    >
      <svg
        viewBox="0 0 24 24"
        className="size-4.5"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={PATHS[state]} />
      </svg>
    </span>
  );
}
