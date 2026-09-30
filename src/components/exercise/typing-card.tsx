"use client";

import { type ReactNode, useRef, useState } from "react";

import { AnswerBox } from "@/components/exercise/answer-box";
import { type AnswerResult, AnswerResultSheet } from "@/components/exercise/answer-result-sheet";
import { CheckBar } from "@/components/exercise/check-bar";
import { PromptPanel } from "@/components/exercise/prompt-panel";
import { useResultFeedback } from "@/components/exercise/use-result-feedback";
import type { FeedbackState } from "@/components/kit/feedback-badge";

export type TypingResult = AnswerResult;

interface TypingCardProps {
  /** The English sentence to write in Estonian (or, for dictation, the audio buttons). */
  prompt: ReactNode;
  /** The small line above the prompt. */
  label?: string;
  /** Set by the caller once it has graded the typed text. Shows the sheet. */
  result?: TypingResult | undefined;
  /** Called with the typed text when the learner checks. */
  onAnswer: (typed: string) => void;
  onContinue: () => void;
  /** Text already typed, for showing a state. */
  initialValue?: string;
  /** Called once when a result arrives, so the app can play the kannel note. */
  onFeedback?: (state: FeedbackState) => void;
}

/** Keyed by the caller with the item id, so state starts fresh for each item. */
export function TypingCard({
  prompt,
  label = "Write in Estonian",
  result,
  onAnswer,
  onContinue,
  initialValue = "",
  onFeedback,
}: TypingCardProps) {
  const [value, setValue] = useState(initialValue);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  useResultFeedback(result?.state, onFeedback);
  const [submitted, setSubmitted] = useState(false);
  const checked = result !== undefined;
  // Locked from the first check, so a second Enter or tap before `result` arrives is ignored.
  const locked = checked || submitted;
  const empty = value.trim() === "";

  const act = () => {
    if (checked) onContinue();
    else if (!empty && !submitted) {
      setSubmitted(true);
      onAnswer(value);
    }
  };

  return (
    <div className="flex w-full flex-1 flex-col">
      <div className="flex flex-col gap-4 px-4 py-3 md:px-0">
        <PromptPanel label={label} state={result?.state} caretRef={inputRef}>
          {prompt}
        </PromptPanel>
        <AnswerBox
          value={value}
          onChange={(next) => {
            if (!locked) setValue(next);
          }}
          onEnter={act}
          inputRef={inputRef}
          state={result?.state}
          readOnly={locked}
        />
      </div>
      <div className="grow md:hidden" />
      <CheckBar inputRef={inputRef} disabled={empty || locked} onCheck={act} />
      {result ? <AnswerResultSheet result={result} typed={value} onContinue={onContinue} /> : null}
    </div>
  );
}
