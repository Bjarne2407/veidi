"use client";

import { TYPING_FIXTURE as F } from "@/components/exercise/__fixtures__/lesson";
import { TypingCard, type TypingResult } from "@/components/exercise/typing-card";

const noop = () => undefined;

const STATES = {
  empty: { typed: "" },
  typing: { typed: "Kas sa räägid" },
  correct: { typed: F.answer, result: { state: "correct", answer: F.answer } },
  almost: {
    typed: F.almostTyped,
    result: { state: "almost", answer: F.answer, marked: [...F.almostMarked] },
  },
  wrong: { typed: F.wrongTyped, result: { state: "wrong", answer: F.answer } },
  // "I don't know": nothing typed, the answer shown.
  "dont-know": { typed: "", result: { state: "wrong", answer: F.answer } },
} as const satisfies Record<string, { typed: string; result?: TypingResult }>;

/** Client wrapper so the server page can show the card with callbacks. */
export function TypingCardDemo({ state }: { state: keyof typeof STATES }) {
  const shown: { typed: string; result?: TypingResult } = STATES[state];
  return (
    <TypingCard
      prompt={F.prompt}
      result={shown.result}
      initialValue={shown.typed}
      onAnswer={noop}
      onContinue={noop}
    />
  );
}
