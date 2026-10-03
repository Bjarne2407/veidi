"use client";

import { cn } from "cn";

interface SoundPairTileProps {
  et: string;
  en: string;
  /** Whether this tile's clip is the one playing. Ignored without `onPlay`. */
  playing: boolean;
  /** Plays the word. Without it the tile is plain text: a word with no audio. */
  onPlay?: (() => void) | undefined;
}

function Speaker({ playing }: { playing: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5">
      <path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z" fill="currentColor" />
      <path
        d="M15.5 9.5a3.5 3.5 0 0 1 0 5M18 7a7 7 0 0 1 0 10"
        stroke="currentColor"
        fill="none"
        strokeWidth="1.8"
        strokeLinecap="round"
        className={cn(playing && "animate-pulse-w")}
      />
    </svg>
  );
}

const TILE =
  "bg-paper-2 text-ink rounded-md min-h-16 px-3 py-2.5 flex items-center gap-2.5 text-left";

export function SoundPairTile({ et, en, playing, onPlay }: SoundPairTileProps) {
  const words = (
    <span className="min-w-0">
      <span className="block text-lg leading-[1.25] font-semibold">{et}</span>{" "}
      <span className="text-ink-2 block text-sm">{en}</span>
    </span>
  );
  if (!onPlay) return <div className={TILE}>{words}</div>;
  return (
    <button
      type="button"
      data-state={playing ? "playing" : "idle"}
      onClick={onPlay}
      className={cn(
        TILE,
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "grid size-9 flex-none place-items-center rounded-full",
          "transition-colors duration-(--dur-fast) ease-(--ease-out)",
          playing ? "bg-brand text-brand-ink" : "bg-paper text-brand",
        )}
      >
        <Speaker playing={playing} />
      </span>
      <span className="sr-only">Play</span> {words}
    </button>
  );
}
