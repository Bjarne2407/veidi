"use client";

import { useRef, useState } from "react";

import { type AnswerResult, AnswerResultSheet } from "@/components/exercise/answer-result-sheet";
import { CheckBar } from "@/components/exercise/check-bar";
import { GapInput } from "@/components/exercise/gap-input";
import { PromptPanel } from "@/components/exercise/prompt-panel";
import { useCardAct } from "@/components/exercise/use-card-act";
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
  /** Shows "I don't know" under Check. The caller answers with a wrong `result` that carries the sentence. */
  onDontKnow?: () => void;
}

function Hint({ text }: { text: string }) {
  return (
    <div>
      <span className="bg-paper-2 text-ink-2 inline-block rounded-pill px-3 py-1 text-sm">
        {text}
      </span>
    </div>
  );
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
  onDontKnow,
}: ClozeCardProps) {
  const [value, setValue] = useState(initialValue);
  const inputRef = useRef<HTMLInputElement>(null);
  useResultFeedback(result?.state, onFeedback);
  const empty = value.trim() === "";
  const { locked, act, dontKnow } = useCardAct({
    checked: result !== undefined,
    ready: !empty,
    onSubmit: () => {
      onAnswer(value);
    },
    onContinue,
    onDontKnow,
  });
  useFocusOnMount(inputRef, true);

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
        {hint ? <Hint text={hint} /> : null}
      </div>
      <CheckBar
        inputRef={inputRef}
        disabled={empty || locked}
        onCheck={act}
        onDontKnow={dontKnow}
      />
      {result ? <AnswerResultSheet result={result} typed={value} onContinue={onContinue} /> : null}
    </div>
  );
}
