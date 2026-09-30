"use client";

import { type ReactNode, useRef, useState } from "react";

import { AnswerBox } from "@/components/exercise/answer-box";
import { type AnswerResult, AnswerResultSheet } from "@/components/exercise/answer-result-sheet";
import { CheckBar } from "@/components/exercise/check-bar";
import { PromptPanel } from "@/components/exercise/prompt-panel";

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
}

export function TypingCard({
  prompt,
  label = "Write in Estonian",
  result,
  onAnswer,
  onContinue,
  initialValue = "",
}: TypingCardProps) {
  const [value, setValue] = useState(initialValue);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const checked = result !== undefined;
  const empty = value.trim() === "";

  const act = () => {
    if (checked) onContinue();
    else if (!empty) onAnswer(value);
  };

  return (
    <div className="relative flex min-h-[640px] w-full flex-col">
      <div className="flex flex-col gap-4 px-4 py-3 lg:px-0">
        <PromptPanel label={label}>{prompt}</PromptPanel>
        <AnswerBox
          value={value}
          onChange={(next) => {
            if (!checked) setValue(next);
          }}
          onEnter={act}
          inputRef={inputRef}
          state={result?.state}
          readOnly={checked}
        />
      </div>
      <div className="grow" />
      <CheckBar inputRef={inputRef} disabled={empty || checked} onCheck={act} />
      {result ? <AnswerResultSheet result={result} typed={value} onContinue={onContinue} /> : null}
    </div>
  );
}
