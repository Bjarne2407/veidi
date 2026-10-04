"use client";

import { useEffect } from "react";

import { CardLinks } from "@/components/exercise/card-links";
import { usePlayAll } from "@/components/exercise/use-play-all";
import { Button } from "@/components/ui/button";
import type { Dialogue } from "@/contracts/content";

interface ListenScreenProps {
  dialogue: Dialogue;
  /** Audio paths keyed by Estonian text. */
  audio: Readonly<Record<string, string>>;
  /** Play the whole conversation as the screen opens. Leaving the screen stops it. */
  autoplay?: boolean;
  onContinue: () => void;
  onCantListen?: (() => void) | undefined;
}

/** The first screen of the listening quiz: hear the conversation before any text shows. */
export function ListenScreen({
  dialogue,
  audio,
  autoplay = true,
  onContinue,
  onCantListen,
}: ListenScreenProps) {
  const player = usePlayAll(dialogue.lines.map((line) => audio[line.et]));
  const { start } = player;

  useEffect(() => {
    if (autoplay) start();
    // Once, on mount: `start` changes every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps, @eslint-react/exhaustive-deps
  }, []);

  return (
    <div className="mx-auto flex w-full max-w-(--w-reading) flex-col">
      <div className="grid gap-4 px-4 pt-6 pb-6 text-center">
        <p className="text-ink text-xl leading-snug font-semibold">
          Listen to the whole conversation. Don&apos;t read along: the text comes after the
          questions.
        </p>
        <div className="flex justify-center">
          <Button
            variant="accent"
            disabled={player.index !== null}
            onClick={start}
            className="px-5 py-3"
          >
            Play conversation
          </Button>
        </div>
      </div>
      <div className="px-4 pt-3 pb-5">
        <Button full onClick={onContinue}>
          To the questions
        </Button>
      </div>
      <CardLinks onCantListen={onCantListen} />
    </div>
  );
}
