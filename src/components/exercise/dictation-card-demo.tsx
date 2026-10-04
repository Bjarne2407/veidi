"use client";

import { DICTATION_FIXTURE as F } from "@/components/exercise/__fixtures__/lesson";
import type { AnswerResult } from "@/components/exercise/answer-result-sheet";
import { DictationCard } from "@/components/exercise/dictation-card";

const noop = () => undefined;

const STATES = {
  empty: { typed: "" },
  typing: { typed: "Ma ei" },
  correct: { typed: F.answer, result: { state: "correct", answer: F.answer } },
  almost: {
    typed: F.almostTyped,
    result: { state: "almost", answer: F.answer, marked: [...F.almostMarked] },
  },
  wrong: { typed: F.wrongTyped, result: { state: "wrong", answer: F.answer } },
} as const satisfies Record<string, { typed: string; result?: AnswerResult }>;

export type DictationDemoState = keyof typeof STATES;

/** Client wrapper so the server page can show the card with callbacks. */
export function DictationCardDemo({
  state,
  links = false,
}: {
  state: DictationDemoState;
  links?: boolean;
}) {
  const shown: { typed: string; result?: AnswerResult } = STATES[state];
  return (
    <DictationCard
      audioSrc={F.audioSrc}
      result={shown.result}
      initialValue={shown.typed}
      onAnswer={noop}
      onContinue={noop}
      {...(links ? { onDontKnow: noop, onCantListen: noop } : {})}
    />
  );
}
