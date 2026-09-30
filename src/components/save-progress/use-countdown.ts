"use client";

import { useEffect, useState } from "react";

/** Whole seconds left, ticking down to 0. Starts running on mount. */
export function useCountdown(fromSeconds: number) {
  const [seconds, setSeconds] = useState(fromSeconds);
  const running = seconds > 0;
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setSeconds((s) => Math.max(0, s - 1));
    }, 1000);
    return () => {
      clearInterval(id);
    };
  }, [running]);
  return {
    seconds,
    restart: () => {
      setSeconds(fromSeconds);
    },
    stop: () => {
      setSeconds(0);
    },
  };
}
