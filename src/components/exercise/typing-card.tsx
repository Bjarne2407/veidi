"use client";

import { cn } from "cn";
import { type ReactNode, useRef, useState } from "react";

import { AnswerBox } from "@/components/exercise/answer-box";
import { type AnswerResult, AnswerResultSheet } from "@/components/exercise/answer-result-sheet";
import { CheckBar } from "@/components/exercise/check-bar";
import { PromptPanel } from "@/components/exercise/prompt-panel";
import { useCardAct } from "@/components/exercise/use-card-act";
import { useFocusOnMount } from "@/components/exercise/use-focus-on-mount";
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
  /** Opt-in keyboard-open layout. Only the caller decides; the card never does. */
  compact?: boolean;
  /** Focus entered or left the answer box. */
  onFocusChange?: (focused: boolean) => void;
  /** Focus the answer box on mount. */
  autoFocus?: boolean;
  /** Shows "I don't know" under Check. The caller answers with a wrong `result` that carries the answer. */
  onDontKnow?: () => void;
  /** Shows "Can't listen now" under Check (dictation). */
  onCantListen?: () => void;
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
  compact = false,
  onFocusChange,
  autoFocus,
  onDontKnow,
  onCantListen,
}: TypingCardProps) {
  const [value, setValue] = useState(initialValue);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  useResultFeedback(result?.state, onFeedback);
  const empty = value.trim() === "";
  const { locked, act, dontKnow, cantListen } = useCardAct({
    checked: result !== undefined,
    ready: !empty,
    onSubmit: () => {
      onAnswer(value);
    },
    onContinue,
    onDontKnow,
    onCantListen,
  });

  useFocusOnMount(inputRef, autoFocus);

  return (
    <div className="flex w-full flex-1 flex-col">
      <div className={cn("flex flex-col px-4 md:px-0", compact ? "gap-3 pt-1 pb-3" : "gap-4 py-3")}>
        <PromptPanel label={label} state={result?.state} caretRef={inputRef} compact={compact}>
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
          compact={compact}
          {...(onFocusChange ? { onFocusChange } : {})}
        />
      </div>
      <CheckBar
        inputRef={inputRef}
        disabled={empty || locked}
        onCheck={act}
        onDontKnow={dontKnow}
        onCantListen={cantListen}
      />
      {result ? <AnswerResultSheet result={result} typed={value} onContinue={onContinue} /> : null}
    </div>
  );
}
