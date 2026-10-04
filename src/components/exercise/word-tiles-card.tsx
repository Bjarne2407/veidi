"use client";

import { useState } from "react";

import { CardLinks } from "@/components/exercise/card-links";
import { FeedbackSheet } from "@/components/exercise/feedback-sheet";
import { PromptPanel } from "@/components/exercise/prompt-panel";
import { useCardAct } from "@/components/exercise/use-card-act";
import { useGlance } from "@/components/exercise/use-glance";
import { useResultFeedback } from "@/components/exercise/use-result-feedback";
import type { FeedbackState } from "@/components/kit/feedback-badge";
import { KeyBadge } from "@/components/kit/key-badge";
import { TileTray } from "@/components/kit/tile-tray";
import { Button } from "@/components/ui/button";

export interface WordTilesResult {
  state: "correct" | "wrong";
  /** The right sentence as it should be shown, e.g. "Ma ei saa aru." */
  answer: string;
  /** English for the correct sheet. */
  translation: string;
}

interface WordTilesCardProps {
  /** The English sentence to build in Estonian. */
  prompt: string;
  /** The bank, in the order shown. */
  words: string[];
  /** Set by the caller once it has graded the built sentence. Shows the sheet. */
  result?: WordTilesResult | undefined;
  /** Called with the built sentence when the learner checks. */
  onAnswer: (sentence: string) => void;
  onContinue: () => void;
  /** Tiles already placed (indices into `words`), for showing a state. */
  initialValue?: number[];
  /** Called once when a result arrives, so the app can play the kannel note. */
  onFeedback?: (state: FeedbackState) => void;
  /** Shows "I don't know" under Check. The caller answers with a wrong `result` that carries the sentence. */
  onDontKnow?: () => void;
}

function TilesSheet({
  result,
  built,
  onContinue,
}: {
  result: WordTilesResult;
  built: string;
  onContinue: () => void;
}) {
  return (
    <FeedbackSheet
      state={result.state}
      answer={result.state === "wrong" ? result.answer : undefined}
      sub={
        result.state === "correct"
          ? `${result.answer} ${result.translation}`
          : built === ""
            ? undefined
            : `You built: ${built}`
      }
      onContinue={onContinue}
    />
  );
}

function TilesFooter({
  disabled,
  onCheck,
  onDontKnow,
}: {
  disabled: boolean;
  onCheck: () => void;
  onDontKnow?: (() => void) | undefined;
}) {
  return (
    <>
      <div className="px-4 pt-3 pb-5 md:px-0 md:py-4">
        <Button variant="accent" full disabled={disabled} onClick={onCheck}>
          Check
        </Button>
      </div>
      <CardLinks onDontKnow={onDontKnow} />
      <p className="text-ink-3 hidden px-4 text-xs lg:block lg:px-0">
        <KeyBadge>Enter</KeyBadge> checks and continues
      </p>
    </>
  );
}

/** Keyed by the caller with the item id, so state starts fresh for each item. */
export function WordTilesCard({
  prompt,
  words,
  result,
  onAnswer,
  onContinue,
  initialValue = [],
  onFeedback,
  onDontKnow,
}: WordTilesCardProps) {
  const [value, setValue] = useState(initialValue);
  const sentence = value.map((i) => words[i]).join(" ");
  useResultFeedback(result?.state, onFeedback);
  const { rootRef, glance, look } = useGlance('[aria-label="Your sentence"]');
  const { locked, act, dontKnow } = useCardAct({
    checked: result !== undefined,
    ready: value.length > 0,
    onSubmit: () => {
      onAnswer(sentence);
    },
    onContinue,
    onDontKnow,
  });

  return (
    // Enter checks and continues, as in the mockup. It bubbles up from the focused tile or button.
    // eslint-disable-next-line jsx-a11y-x/no-static-element-interactions
    <div
      ref={rootRef}
      tabIndex={-1}
      className="flex w-full flex-1 flex-col"
      onKeyDown={(e) => {
        if (e.key !== "Enter") return;
        // On a tile, Enter keeps its default: it places or removes the tile.
        if (e.target instanceof Element && e.target.closest("[data-tile]")) return;
        e.preventDefault();
        act();
      }}
    >
      {/* flex: 1 0 auto, so the body never shrinks under the spacer and swallows taps. */}
      <div
        data-testid="tiles-body"
        className="flex flex-[1_0_auto] flex-col gap-4 px-4 py-3 md:flex-none md:px-0"
      >
        <PromptPanel label="Build it in Estonian" state={result?.state} glance={glance}>
          {prompt}
        </PromptPanel>
        <TileTray
          words={words}
          value={value}
          onChange={(next) => {
            setValue(next);
            // The sentence line stays put while tiles come and go.
            look();
          }}
          disabled={locked}
          state={result?.state}
        />
      </div>
      <div className="grow md:hidden" />
      <TilesFooter disabled={value.length === 0 || locked} onCheck={act} onDontKnow={dontKnow} />
      {result ? <TilesSheet result={result} built={sentence} onContinue={onContinue} /> : null}
    </div>
  );
}
