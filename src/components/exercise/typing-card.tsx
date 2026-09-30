"use client";

import { Fragment, useRef, useState } from "react";

import { AnswerBox } from "@/components/exercise/answer-box";
import { CheckBar } from "@/components/exercise/check-bar";
import { FeedbackSheet } from "@/components/exercise/feedback-sheet";
import { PromptPanel } from "@/components/exercise/prompt-panel";

/** A piece of the right answer; `wrong` pieces are marked when the answer was almost right. */
export interface AnswerSegment {
  text: string;
  wrong?: boolean;
}

export interface TypingResult {
  state: "correct" | "almost" | "wrong";
  /** The right answer as it should be shown. */
  answer: string;
  /** Only for `almost`: the answer split so the wrong letters can be marked. */
  marked?: AnswerSegment[];
}

interface TypingCardProps {
  /** The English sentence to write in Estonian. */
  prompt: string;
  /** Set by the caller once it has graded the typed text. Shows the sheet. */
  result?: TypingResult | undefined;
  /** Called with the typed text when the learner checks. */
  onAnswer: (typed: string) => void;
  onContinue: () => void;
  /** Text already typed, for showing a state. */
  initialValue?: string;
}

function Marked({ segments }: { segments: AnswerSegment[] }) {
  // Keyed by where the piece starts in the answer, which is unique.
  let start = 0;
  return segments.map((s) => {
    const key = start;
    start += s.text.length;
    return (
      <Fragment key={key}>
        {s.wrong ? (
          <mark className="bg-almost text-paper rounded-[4px] px-0.5">{s.text}</mark>
        ) : (
          s.text
        )}
      </Fragment>
    );
  });
}

export function TypingCard({
  prompt,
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
        <PromptPanel label="Write in Estonian">{prompt}</PromptPanel>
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
      {result ? (
        <FeedbackSheet
          state={result.state}
          answer={
            result.state === "correct" ? undefined : result.state === "almost" && result.marked ? (
              <Marked segments={result.marked} />
            ) : (
              result.answer
            )
          }
          sub={
            result.state === "correct"
              ? result.answer
              : result.state === "almost"
                ? "Check the marked letters. It still counts as right."
                : `You wrote: ${value}`
          }
          onContinue={onContinue}
        />
      ) : null}
    </div>
  );
}
