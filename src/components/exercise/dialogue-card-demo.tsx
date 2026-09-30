"use client";

import {
  DIALOGUE_AUDIO_FIXTURE,
  DIALOGUE_FIXTURE,
} from "@/components/exercise/__fixtures__/lesson";
import { DialogueCard } from "@/components/exercise/dialogue-card";

const noop = () => undefined;

/** Client wrapper so the server page can show the card with a callback. */
export function DialogueCardDemo({ initialShowEnglish }: { initialShowEnglish?: boolean }) {
  return (
    <DialogueCard
      dialogue={DIALOGUE_FIXTURE}
      learner="Sina"
      unit={3}
      subtitle="At the café"
      audio={DIALOGUE_AUDIO_FIXTURE}
      onDone={noop}
      {...(initialShowEnglish === undefined ? {} : { initialShowEnglish })}
    />
  );
}
