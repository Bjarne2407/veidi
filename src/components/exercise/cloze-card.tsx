"use client";

import { useRef, useState } from "react";

import { type AnswerResult, AnswerResultSheet } from "@/components/exercise/answer-result-sheet";
import { CheckBar } from "@/components/exercise/check-bar";
import { GapInput } from "@/components/exercise/gap-input";
import { PromptPanel } from "@/components/exercise/prompt-panel";
import { useFocusOnMount } from "@/components/exercise/use-focus-on-mount";
import { useResultFeedback } from "@/components/exercise/use-result-feedback";
import type { FeedbackState } from "@/components/kit/feedback-badge";

interface ClozeCardProps {
  /** The English sentence. */
  prompt: string;
  /** The Estonian sentence up to the gap, e.g. "Ma". */
  before: string;
  /** The Estonian sentence after the gap, e.g. "eesti keelt." */
  after: string;
  /** The item's hint, e.g. "rääkima, to speak". */
  hint?: string | undefined;
  /** Set by the caller once it has graded the typed word. `answer` is the whole sentence. */
  result?: AnswerResult | undefined;
  /** Called with the typed word when the learner checks. */
  onAnswer: (typed: string) => void;
  onContinue: () => void;
  initialValue?: string;
  /** Called once when a result arrives, so the app can play the kannel note. */
  onFeedback?: (state: FeedbackState) => void;
}

/** Keyed by the caller with the item id, so state starts fresh for each item. */
export function ClozeCard({
  prompt,
  before,
  after,
  hint,
  result,
  onAnswer,
  onContinue,
  initialValue = "",
  onFeedback,
}: ClozeCardProps) {
  const [value, setValue] = useState(initialValue);
  const inputRef = useRef<HTMLInputElement>(null);
  useResultFeedback(result?.state, onFeedback);
  const [submitted, setSubmitted] = useState(false);
  const checked = result !== undefined;
  // Locked from the first check, so a second Enter or tap before `result` arrives is ignored.
  const locked = checked || submitted;
  const empty = value.trim() === "";
  useFocusOnMount(inputRef, true);

  const act = () => {
    if (checked) onContinue();
    else if (!empty && !submitted) {
      setSubmitted(true);
      onAnswer(value);
    }
  };

  return (
    <div className="flex w-full flex-1 flex-col">
      <div className="flex flex-col gap-4 text-center px-4 py-3 md:px-0">
        <PromptPanel label="Fill the gap" state={result?.state} caretRef={inputRef}>
          {prompt}
        </PromptPanel>
        <p className="text-xl leading-[1.7] font-semibold tracking-tight md:text-2xl">
          {before}{" "}
          <GapInput
            value={value}
            onChange={(next) => {
              if (!locked) setValue(next);
            }}
            onEnter={act}
            inputRef={inputRef}
            state={result?.state}
            readOnly={locked}
          />{" "}
          {after}
        </p>
        {hint ? (
          <div>
            <span className="bg-paper-2 text-ink-2 inline-block rounded-pill px-3 py-1 text-sm">
              {hint}
            </span>
          </div>
        ) : null}
      </div>
      <CheckBar inputRef={inputRef} disabled={empty || locked} onCheck={act} />
      {result ? <AnswerResultSheet result={result} typed={value} onContinue={onContinue} /> : null}
    </div>
  );
}
