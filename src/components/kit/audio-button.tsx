"use client";

import { cn } from "cn";
import { type MouseEvent, useEffect, useRef, useState } from "react";

type Mode = "normal" | "slow";

// Round 5 speaks the slow button at rate 0.65.
const SLOW_RATE = 0.65;

interface AudioButtonProps {
  src: string;
  /** A separate slow recording. Without it, `src` plays at 0.65 speed. */
  slowSrc?: string;
  /** `large` is the 72 px brand button for listening exercises, `medium` the 56 px one. */
  size?: "normal" | "medium" | "large";
  /** Keeps focus where it is (e.g. in a text box) when a button is pressed. */
  keepFocus?: boolean;
  /** `false` drops the slow button. Defaults to `true`. */
  slow?: boolean;
  className?: string;
}

function Speaker({ className, playing }: { className: string; playing: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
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

const ROUND =
  "grid shrink-0 place-items-center rounded-pill p-0 text-[11px] font-bold " +
  "transition-colors duration-(--dur-fast) ease-(--ease-out) " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

const SIZES = {
  normal: { button: "size-11", icon: "size-5", brand: false },
  medium: { button: "size-14", icon: "size-6", brand: true },
  large: { button: "size-18", icon: "size-[30px]", brand: true },
} as const;

function stayPut(e: MouseEvent<HTMLButtonElement>) {
  e.preventDefault();
}

function useClip(src: string, slowSrc: string | undefined) {
  const [playing, setPlaying] = useState<Mode | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const stop = () => {
    audioRef.current?.pause();
    audioRef.current = null;
  };

  useEffect(() => stop, []);

  const play = (mode: Mode) => {
    stop();
    const audio = new Audio(mode === "slow" && slowSrc ? slowSrc : src);
    if (mode === "slow" && !slowSrc) audio.playbackRate = SLOW_RATE;
    audioRef.current = audio;
    const idle = () => {
      if (audioRef.current !== audio) return;
      audioRef.current = null;
      setPlaying(null);
    };
    audio.addEventListener("ended", idle);
    audio.addEventListener("error", idle);
    setPlaying(mode);
    audio.play().catch(idle);
  };
  return { playing, play };
}

export function AudioButton({
  src,
  slowSrc,
  size = "normal",
  keepFocus = false,
  slow = true,
  className,
}: AudioButtonProps) {
  const { playing, play } = useClip(src, slowSrc);
  const { button, icon, brand } = SIZES[size];
  const keep = keepFocus ? { onMouseDown: stayPut } : {};
  const main = playing === "normal";
  const slowing = playing === "slow";
  return (
    <span className={cn("inline-flex items-center", brand ? "gap-3" : "gap-1.5", className)}>
      <button
        type="button"
        aria-label="Play"
        {...keep}
        data-state={main ? "playing" : "idle"}
        onClick={() => {
          play("normal");
        }}
        className={cn(
          ROUND,
          button,
          brand || main ? "bg-brand text-brand-ink" : "bg-paper text-brand",
        )}
      >
        <Speaker className={icon} playing={main} />
      </button>
      {slow ? (
        <button
          type="button"
          aria-label="Play slowly"
          {...keep}
          data-state={slowing ? "playing" : "idle"}
          onClick={() => {
            play("slow");
          }}
          className={cn(
            ROUND,
            "size-11",
            slowing ? "bg-brand text-brand-ink" : "bg-paper text-brand",
          )}
        >
          slow
        </button>
      ) : null}
    </span>
  );
}
