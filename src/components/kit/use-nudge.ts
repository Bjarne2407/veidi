import { useState } from "react";

import { useReducedMotion } from "@/components/kit/use-reduced-motion";

/**
 * Wrong-answer nudge. Spread onto the element:
 * `className={cn(base, nudge.className)}` and `onAnimationEnd={nudge.onAnimationEnd}`,
 * then call `nudge.play()`. A call during the 320 ms run is ignored.
 * Under reduced motion `className` stays empty.
 */
export function useNudge() {
  const reduced = useReducedMotion();
  const [playing, setPlaying] = useState(false);
  return {
    className: playing && !reduced ? "animate-nudge" : "",
    onAnimationEnd: () => {
      setPlaying(false);
    },
    play: () => {
      setPlaying(true);
    },
  };
}
