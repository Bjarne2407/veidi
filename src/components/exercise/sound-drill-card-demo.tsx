"use client";

import { DRILL_FIXTURE as F } from "@/components/exercise/__fixtures__/lesson";
import { SoundDrillCard } from "@/components/exercise/sound-drill-card";

const noop = () => undefined;

/** Client wrapper so the server page can show the card with callbacks. */
export function SoundDrillCardDemo({ picked }: { picked?: 0 | 1 }) {
  return (
    <SoundDrillCard
      pair={F.pair}
      target={F.target}
      audioSrc={F.audioSrc}
      picked={picked}
      notes={F.notes}
      onPick={noop}
      onContinue={noop}
    />
  );
}
