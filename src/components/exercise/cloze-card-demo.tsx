"use client";

import { CLOZE_FIXTURE as F } from "@/components/exercise/__fixtures__/lesson";
import type { AnswerResult } from "@/components/exercise/answer-result-sheet";
import { ClozeCard } from "@/components/exercise/cloze-card";

const noop = () => undefined;

const STATES = {
  empty: { typed: "" },
  typing: { typed: "rääg" },
  correct: {
    typed: F.word,
    result: { state: "correct", answer: F.answer, translation: F.translation },
  },
  almost: {
    typed: F.almostTyped,
    result: { state: "almost", answer: F.answer, marked: [...F.almostMarked] },
  },
  wrong: { typed: F.wrongTyped, result: { state: "wrong", answer: F.answer } },
} as const satisfies Record<string, { typed: string; result?: AnswerResult }>;

export type ClozeDemoState = keyof typeof STATES;

/** Client wrapper so the server page can show the card with callbacks. */
export function ClozeCardDemo({ state }: { state: ClozeDemoState }) {
  const shown: { typed: string; result?: AnswerResult } = STATES[state];
  return (
    <ClozeCard
      prompt={F.prompt}
      before={F.before}
      after={F.after}
      hint={F.hint}
      result={shown.result}
      initialValue={shown.typed}
      onAnswer={noop}
      onContinue={noop}
    />
  );
}
