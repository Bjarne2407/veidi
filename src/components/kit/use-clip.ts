"use client";

import { useEffect, useRef, useState } from "react";

export type Mode = "normal" | "slow";

// Round 5 speaks the slow button at rate 0.65.
export const SLOW_RATE = 0.65;

export interface Playing {
  /** The `src` given to `play`, also when the `slowSrc` recording is what plays. */
  src: string;
  mode: Mode;
}

/** One clip at a time: a new `play` stops whatever this hook was playing. */
export function useClip() {
  const [playing, setPlaying] = useState<Playing | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const stop = () => {
    audioRef.current?.pause();
    audioRef.current = null;
  };

  useEffect(() => stop, []);

  const play = (src: string, mode: Mode, slowSrc?: string) => {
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
    setPlaying({ src, mode });
    audio.play().catch(idle);
  };
  return { playing, play };
}
