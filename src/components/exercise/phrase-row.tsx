"use client";

import { cn } from "cn";
import type { ReactNode } from "react";

import type { Mode } from "@/components/kit/use-clip";

interface PhraseRowProps {
  et: string;
  en: string;
  /** Audio path for the Estonian text. Without one the row only opens: no circle, no Slow. */
  audioSrc?: string | undefined;
  open: boolean;
  /** How this row's clip is playing, or null when it is not the one playing. */
  playMode: Mode | null;
  /** A tap on the row: the list plays the phrase and opens the row. */
  onTap: () => void;
  /** The Slow pill. */
  onSlow: () => void;
  /** The report control, e.g. the flag. Shown in the open row only. */
  report?: ReactNode;
}

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const PILL =
  "border-brand/35 text-ink inline-flex min-h-11 items-center gap-1.5 rounded-pill border-2 px-4 py-2 text-sm font-semibold";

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

function Circle({ playing }: { playing: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid size-10 flex-none place-items-center rounded-full",
        "transition-colors duration-(--dur-fast) ease-(--ease-out)",
        playing ? "bg-brand text-brand-ink" : "bg-paper text-brand",
      )}
    >
      <Speaker playing={playing} />
    </span>
  );
}

/** One phrase of a new lesson: a row that plays on a tap and opens to Slow and the report slot. */
export function PhraseRow({
  et,
  en,
  audioSrc,
  open,
  playMode,
  onTap,
  onSlow,
  report,
}: PhraseRowProps) {
  const slowPlaying = playMode === "slow";
  return (
    <li className={cn("bg-paper-2 rounded-md", open && "bg-brand-soft pb-3.5")}>
      <button
        type="button"
        aria-expanded={open}
        data-state={playMode === "normal" ? "playing" : "idle"}
        onClick={onTap}
        className={cn(
          "text-ink flex w-full items-center gap-3 rounded-md py-3 pr-4 pl-3 text-left",
          FOCUS,
        )}
      >
        {audioSrc ? <Circle playing={playMode === "normal"} /> : null}
        {audioSrc ? <span className="sr-only">Play</span> : null}{" "}
        <span className="min-w-0">
          <span className="block text-lg leading-[1.25] font-semibold md:text-xl">{et}</span>{" "}
          <span className="text-ink-2 block text-sm">{en}</span>
        </span>
      </button>
      {open ? (
        <div className={cn("flex flex-wrap gap-2 pr-4", audioSrc ? "pl-16" : "pl-3")}>
          {audioSrc ? (
            <button
              type="button"
              aria-label="Play slowly"
              data-state={slowPlaying ? "playing" : "idle"}
              onClick={onSlow}
              className={cn(PILL, FOCUS, slowPlaying && "bg-brand text-brand-ink")}
            >
              Slow
            </button>
          ) : null}
          {report}
        </div>
      ) : null}
    </li>
  );
}
