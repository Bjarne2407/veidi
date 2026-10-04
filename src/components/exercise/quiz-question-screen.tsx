"use client";

import { useEffect, useRef } from "react";

import { CardLinks } from "@/components/exercise/card-links";
import { QuizOption } from "@/components/exercise/quiz-option";
import { QuizQuestionHeader } from "@/components/exercise/quiz-question-header";
import { usePlayAll } from "@/components/exercise/use-play-all";
import { Button } from "@/components/ui/button";
import type { Dialogue } from "@/contracts/content";

interface QuizQuestionScreenProps {
  dialogue: Dialogue;
  audio: Readonly<Record<string, string>>;
  /** Zero-based. Keyed by the caller so each question starts fresh. */
  index: number;
  /** The learner's pick. Unset until they choose; the first pick is the one that counts. */
  picked?: number | undefined;
  onPick: (option: number) => void;
  onNext: () => void;
  onCantListen?: (() => void) | undefined;
}

function statusText(question: Dialogue["questions"][number], picked: number): string {
  if (picked === question.answer) return "Õige! Correct.";
  return `Not quite. The answer is ${question.options[question.answer]}`;
}

/** One question of the listening quiz, with "Hear it again" replaying the whole conversation. */
export function QuizQuestionScreen({
  dialogue,
  audio,
  index,
  picked,
  onPick,
  onNext,
  onCantListen,
}: QuizQuestionScreenProps) {
  const question = dialogue.questions[index];
  const player = usePlayAll(dialogue.lines.map((line) => audio[line.et]));
  const nextRef = useRef<HTMLButtonElement>(null);
  const answered = picked !== undefined;

  useEffect(() => {
    if (answered) nextRef.current?.focus();
  }, [answered]);

  if (!question) return null;
  const stateOf = (option: number) => {
    if (option === question.answer) return answered ? "right" : undefined;
    return picked === option ? "miss" : undefined;
  };

  const status = answered ? statusText(question, picked) : "";

  return (
    <div className="mx-auto flex w-full max-w-(--w-reading) flex-col">
      <div className="grid gap-4 px-4 pt-4 pb-6">
        <QuizQuestionHeader index={index} of={dialogue.questions.length} question={question.q} />
        <div className="grid gap-2.5">
          {question.options.map((option, i) => (
            <QuizOption
              key={option}
              text={option}
              state={stateOf(i)}
              answered={answered}
              onPick={() => {
                if (!answered) onPick(i);
              }}
            />
          ))}
        </div>
        <p role="status" className="sr-only">
          {status}
        </p>
        <div className="flex justify-center">
          <Button variant="quiet" disabled={player.index !== null} onClick={player.start}>
            Hear it again
          </Button>
        </div>
      </div>
      <div className="px-4 pt-3 pb-5">
        <Button ref={nextRef} full disabled={!answered} onClick={onNext}>
          Next
        </Button>
      </div>
      <CardLinks onCantListen={onCantListen} />
    </div>
  );
}
