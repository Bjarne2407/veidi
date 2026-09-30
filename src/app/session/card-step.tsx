"use client";

import { useState } from "react";

import { AnswerReportContext } from "@/components/exercise/answer-report-context";
import { ClozeCard } from "@/components/exercise/cloze-card";
import { DictationCard } from "@/components/exercise/dictation-card";
import { TypingCard } from "@/components/exercise/typing-card";
import { WordTilesCard } from "@/components/exercise/word-tiles-card";
import { ReportButton } from "@/components/report/report-button";
import type { CardActivity } from "@/contracts/activity";
import type { Item } from "@/contracts/content";

import { AUDIO } from "../_learner/content";
import { sheetResult, splitCloze, tileWords } from "./card-model";
import type { Run } from "./run";

interface Answered {
  typed: string;
  result: ReturnType<typeof sheetResult>;
}

interface CardBodyProps {
  activity: CardActivity;
  item: Item;
  answered: Answered | null;
  onAnswer: (typed: string) => void;
  onContinue: () => void;
}

function CardBody({ activity, item, answered, onAnswer, onContinue }: CardBodyProps) {
  const result = answered?.result;
  switch (activity.mode) {
    case "tiles":
      return (
        <WordTilesCard
          prompt={item.en}
          words={tileWords(item)}
          result={
            result && {
              state: result.state === "wrong" ? "wrong" : "correct",
              answer: item.et,
              translation: item.en,
            }
          }
          onAnswer={onAnswer}
          onContinue={onContinue}
        />
      );
    case "produce":
      return (
        <TypingCard prompt={item.en} result={result} onAnswer={onAnswer} onContinue={onContinue} />
      );
    case "cloze": {
      const { before, after } = splitCloze(item);
      return (
        <ClozeCard
          prompt={item.en}
          before={before}
          after={after}
          hint={item.hint}
          result={result}
          onAnswer={onAnswer}
          onContinue={onContinue}
        />
      );
    }
    case "dictate":
      return (
        <DictationCard
          audioSrc={AUDIO[item.et] ?? ""}
          result={result}
          onAnswer={onAnswer}
          onContinue={onContinue}
        />
      );
  }
}

/** One card: grade on Check (which records it), show the answer sheet, Continue moves on. */
export function CardStep({
  activity,
  item,
  run,
}: {
  activity: CardActivity;
  item: Item;
  run: Run;
}) {
  const [answered, setAnswered] = useState<Answered | null>(null);
  const answer = (typed: string) => {
    const outcome = run.controller.answerCard(typed);
    setAnswered({ typed, result: sheetResult(outcome.result, item, activity.mode, typed) });
  };
  const flag = answered ? (
    <ReportButton
      itemId={item.id}
      mode={activity.mode}
      answer={answered.typed}
      phrase={{ et: item.et, en: item.en }}
    />
  ) : null;
  return (
    <AnswerReportContext value={flag}>
      <CardBody
        activity={activity}
        item={item}
        answered={answered}
        onAnswer={answer}
        onContinue={() => {
          run.controller.next();
          run.refresh();
        }}
      />
    </AnswerReportContext>
  );
}
