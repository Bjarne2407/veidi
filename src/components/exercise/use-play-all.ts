"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Plays audio paths one after another and reports which one is playing.
 * A missing path (undefined) is skipped. Stops on unmount.
 */
export function usePlayAll(sources: readonly (string | undefined)[]) {
  const [index, setIndex] = useState<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const runRef = useRef(0);

  const stop = () => {
    runRef.current += 1;
    audioRef.current?.pause();
    audioRef.current = null;
  };

  useEffect(() => stop, []);

  const playFrom = (i: number, run: number) => {
    if (run !== runRef.current) return;
    const src = sources[i];
    if (i >= sources.length) {
      setIndex(null);
      return;
    }
    setIndex(i);
    if (!src) {
      playFrom(i + 1, run);
      return;
    }
    const audio = new Audio(src);
    audioRef.current = audio;
    const next = () => {
      playFrom(i + 1, run);
    };
    audio.addEventListener("ended", next);
    audio.addEventListener("error", next);
    audio.play().catch(next);
  };

  return {
    /** Index of the line being played, or null. */
    index,
    start: () => {
      if (index !== null) return;
      stop();
      playFrom(0, runRef.current);
    },
  };
}
