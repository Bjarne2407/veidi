import { cn } from "cn";
import type { ReactNode } from "react";

import { FeedbackBadge, type FeedbackState } from "@/components/kit/feedback-badge";
import { Button } from "@/components/ui/button";

interface FeedbackSheetProps {
  /** The grading result. Grading itself happens outside. */
  state: FeedbackState;
  /** Replaces the default title for the state, e.g. "That was kõrv". */
  title?: string;
  /** The right answer, shown large. */
  answer?: ReactNode;
  /** A smaller line under the title or answer. */
  sub?: ReactNode;
  onContinue: () => void;
}

const TITLES: Record<FeedbackState, string> = {
  correct: "Õige! Correct.",
  almost: "Almost",
  wrong: "Not quite. The answer is",
};

const SURFACE: Record<FeedbackState, string> = {
  correct: "bg-brand-soft",
  almost: "bg-almost-soft",
  wrong: "bg-wrong-soft",
};

const TITLE_COLOUR: Record<FeedbackState, string> = {
  correct: "text-brand",
  almost: "text-almost",
  wrong: "text-wrong",
};

/** Slides up over the bottom of the exercise screen (its parent must be `relative`). */
export function FeedbackSheet({ state, title, answer, sub, onContinue }: FeedbackSheetProps) {
  return (
    <div
      role="status"
      aria-label="Feedback"
      data-state={state}
      className={cn(
        "absolute inset-x-0 bottom-0 z-10 mx-auto flex min-h-70 w-full flex-col gap-1.5 rounded-t-lg px-5 pt-5 pb-[34px] text-left",
        "starting:translate-y-[40%] starting:opacity-40 transition-[transform,opacity] duration-(--dur) ease-(--ease-out)",
        SURFACE[state],
      )}
    >
      <div className="grid gap-1">
        <div className="flex items-center gap-2.5">
          <FeedbackBadge state={state} />
          <span className={cn("text-lg font-bold", TITLE_COLOUR[state])}>
            {title ?? TITLES[state]}
          </span>
        </div>
        {answer ? (
          <span className="mt-1.5 text-xl leading-tight font-semibold">{answer}</span>
        ) : null}
        {sub ? <span className="text-ink-2 text-sm">{sub}</span> : null}
      </div>
      <Button
        variant={state === "correct" ? "accent" : "primary"}
        full
        onClick={onContinue}
        className="mt-auto"
      >
        Continue
      </Button>
    </div>
  );
}
