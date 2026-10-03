"use client";

import { cn } from "cn";
import { type ReactNode, type RefObject, use, useEffect, useRef, useState } from "react";

import { AnswerReportContext } from "@/components/exercise/answer-report-context";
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

/** The element's rendered height, kept current; undefined until measured (or without ResizeObserver). */
function useBorderBoxHeight(ref: RefObject<HTMLElement | null>) {
  const [height, setHeight] = useState<number>();
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      setHeight(entry?.borderBoxSize[0]?.blockSize ?? el.getBoundingClientRect().height);
    });
    observer.observe(el, { box: "border-box" });
    return () => {
      observer.disconnect();
    };
  }, [ref]);
  return height;
}

/**
 * Slides up over the bottom of the viewport and stays there (`fixed`), whatever the card scrolls to.
 * On a phone it is a sheet; from md up it is one bar across the screen, content in the exercise column.
 * An in-flow spacer of the same height sits beside it, so the card above can always scroll clear of it.
 * Focus moves to Continue when it appears, so Enter continues after the card locks.
 */
export function FeedbackSheet({ state, title, answer, sub, onContinue }: FeedbackSheetProps) {
  const continueRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const height = useBorderBoxHeight(sheetRef);
  const report = use(AnswerReportContext);
  useEffect(() => {
    continueRef.current?.focus({ preventScroll: true });
  }, []);
  return (
    <>
      {/* Until the sheet is measured, a CSS guess of its height: the phone sheet, the md bar. */}
      <div
        aria-hidden
        data-testid="feedback-spacer"
        className="h-70 shrink-0 md:h-24"
        {...(height === undefined ? {} : { style: { height } })}
      />
      <div
        ref={sheetRef}
        role="status"
        aria-label="Feedback"
        data-state={state}
        className={cn(
          "fixed inset-x-0 bottom-0 z-10 flex min-h-70 flex-col gap-1.5 rounded-t-lg px-5 pt-5 pb-[34px] text-left",
          "md:min-h-0 md:flex-row md:items-center md:gap-5 md:px-[max(20px,calc((100%-var(--w-exercise))/2))] md:pb-6",
          "starting:translate-y-[40%] starting:opacity-40 transition-[transform,opacity] duration-(--dur) ease-(--ease-out)",
          SURFACE[state],
        )}
      >
        <div className="grid gap-1 md:flex-1">
          <div className="flex items-center gap-2.5">
            <FeedbackBadge state={state} />
            <span className={cn("text-lg font-bold", TITLE_COLOUR[state])}>
              {title ?? TITLES[state]}
            </span>
            {report ? <span className="ml-auto">{report}</span> : null}
          </div>
          {answer ? (
            <span className="mt-1.5 text-xl leading-tight font-semibold">{answer}</span>
          ) : null}
          {sub ? <span className="text-ink-2 text-sm">{sub}</span> : null}
        </div>
        <Button
          variant={state === "correct" ? "accent" : "primary"}
          full
          ref={continueRef}
          onClick={onContinue}
          className="mt-auto md:mt-0 md:w-auto md:min-w-45"
        >
          Continue
        </Button>
      </div>
    </>
  );
}
