"use client";

import { TILES_FIXTURE } from "@/components/exercise/__fixtures__/lesson";
import { WordTilesCard, type WordTilesResult } from "@/components/exercise/word-tiles-card";

const noop = () => undefined;

/** Client wrapper so the server page can show the card with callbacks. */
export function WordTilesCardDemo({
  placed,
  state,
}: {
  placed?: number[];
  state?: WordTilesResult["state"];
}) {
  const { answer, translation, prompt, words } = TILES_FIXTURE;
  return (
    <WordTilesCard
      prompt={prompt}
      words={[...words]}
      result={state ? { state, answer, translation } : undefined}
      onAnswer={noop}
      onContinue={noop}
      {...(placed ? { initialValue: placed } : {})}
    />
  );
}
