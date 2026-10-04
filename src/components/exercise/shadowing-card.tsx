"use client";

import { useEffect, useRef } from "react";

import { CardLinks } from "@/components/exercise/card-links";
import { AudioButton } from "@/components/kit/audio-button";
import { Button } from "@/components/ui/button";

export interface ShadowingLine {
  /** The Estonian line to speak along with. */
  et: string;
  audioSrc: string;
  /** A separate slow recording. Without it the kit plays `audioSrc` at 0.65 speed. */
  slowSrc?: string;
}

interface ShadowingCardProps {
  line: ShadowingLine;
  /** Play the line slowly as the card opens. */
  autoplay?: boolean;
  onDone: () => void;
  /** Shows "Can't listen now" under Done. */
  onCantListen?: () => void;
}

/** Shadowing: speak along with the audio. Nothing is recorded or checked. */
export function ShadowingCard({ line, autoplay = true, onDone, onCantListen }: ShadowingCardProps) {
  const audioRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!autoplay) return;
    // Press the kit's own slow button so its audio, stop-on-replay and playing state are reused.
    audioRef.current?.querySelector<HTMLButtonElement>('button[aria-label="Play slowly"]')?.click();
    // Once, on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps, @eslint-react/exhaustive-deps
  }, []);

  return (
    <div className="mx-auto flex w-full max-w-(--w-reading) flex-col">
      <div className="grid gap-4 px-4 pt-6 pb-6 text-center">
        <p className="text-ink-3 text-sm">Shadowing · speak along with the audio, three times</p>
        <p
          lang="et"
          className="text-ink text-3xl leading-tight font-semibold tracking-tight md:text-4xl"
        >
          {line.et}
        </p>
        <p className="text-ink-2 text-base">
          Copy the melody and the long sounds, not only the words. Start slow, then normal speed.
        </p>
        <div ref={audioRef} className="flex justify-center">
          <AudioButton
            src={line.audioSrc}
            {...(line.slowSrc ? { slowSrc: line.slowSrc } : {})}
            size="large"
          />
        </div>
      </div>
      <div className="px-4 pt-3 pb-5">
        <Button full onClick={onDone}>
          Done
        </Button>
      </div>
      <CardLinks onCantListen={onCantListen} />
    </div>
  );
}
