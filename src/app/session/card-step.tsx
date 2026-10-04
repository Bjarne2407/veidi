"use client";

import { useState } from "react";

import { AnswerReportContext } from "@/components/exercise/answer-report-context";
import { ClozeCard } from "@/components/exercise/cloze-card";
import { DictationCard } from "@/components/exercise/dictation-card";
import { ListeningOffSheet } from "@/components/exercise/listening-off-sheet";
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
  onDontKnow: () => void;
  onCantListen: () => void;
  onContinue: () => void;
}

function TilesBody({
  item,
  result,
  onAnswer,
  onDontKnow,
  onContinue,
}: Pick<CardBodyProps, "item" | "onAnswer" | "onDontKnow" | "onContinue"> & {
  result: Answered["result"] | undefined;
}) {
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
      onDontKnow={onDontKnow}
      onContinue={onContinue}
    />
  );
}

function CardBody({
  activity,
  item,
  answered,
  onAnswer,
  onDontKnow,
  onCantListen,
  onContinue,
}: CardBodyProps) {
  const result = answered?.result;
  switch (activity.mode) {
    case "tiles":
      return (
        <TilesBody
          item={item}
          result={result}
          onAnswer={onAnswer}
          onDontKnow={onDontKnow}
          onContinue={onContinue}
        />
      );
    case "produce":
      return (
        <TypingCard
          prompt={item.en}
          result={result}
          onAnswer={onAnswer}
          onDontKnow={onDontKnow}
          onContinue={onContinue}
        />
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
          onDontKnow={onDontKnow}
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
          onDontKnow={onDontKnow}
          onCantListen={onCantListen}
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
  const [listeningOff, setListeningOff] = useState(false);
  const answer = (typed: string) => {
    const outcome = run.controller.answerCard(typed);
    setAnswered({ typed, result: sheetResult(outcome.result, item, activity.mode, typed) });
  };
  // "I don't know": a wrong answer with nothing typed, so the usual wrong-answer sheet shows.
  const dontKnow = () => {
    const outcome = run.controller.dontKnow();
    setAnswered({ typed: "", result: sheetResult(outcome.result, item, activity.mode, "") });
  };
  const moveOn = () => {
    run.controller.next();
    run.refresh();
  };
  const flag = answered ? (
    <ReportButton
      itemId={item.id}
      mode={activity.mode}
      answer={answered.typed || undefined}
      phrase={{ et: item.et, en: item.en }}
    />
  ) : null;
  return (
    <AnswerReportContext value={flag}>
      <div inert={listeningOff} className="contents">
        <CardBody
          activity={activity}
          item={item}
          answered={answered}
          onAnswer={answer}
          onDontKnow={dontKnow}
          onCantListen={() => {
            run.controller.cantListen();
            setListeningOff(true);
          }}
          onContinue={moveOn}
        />
      </div>
      <ListeningOffSheet open={listeningOff} onContinue={moveOn} />
    </AnswerReportContext>
  );
}
