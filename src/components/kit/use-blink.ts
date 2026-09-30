import { type RefObject, useEffect } from "react";

import {
  BLINK_MS,
  DOUBLE_BLINK_GAP_MS,
  DOUBLE_BLINK_MS,
  nextBlinkDelay,
  planBlink,
} from "@/components/kit/penguin-logic";

/** Blinks by toggling `pg-blink` on the svg. Off under reduced motion. */
export function useBlink(svgRef: RefObject<SVGSVGElement | null>, reduced: boolean) {
  useEffect(() => {
    if (reduced) return;
    const svg = svgRef.current;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const later = (fn: () => void, ms: number) => {
      const id = setTimeout(() => {
        timers.delete(id);
        fn();
      }, ms);
      timers.add(id);
    };
    const shut = (on: boolean) => svg?.classList.toggle("pg-blink", on);
    const blinkOnce = (at: number, ms: number) => {
      if (at === 0) shut(true);
      else later(() => shut(true), at);
      later(() => shut(false), at + ms);
    };
    const chance = () => {
      const plan = planBlink(Math.random);
      if (plan.blink) blinkOnce(0, BLINK_MS);
      if (plan.double) blinkOnce(DOUBLE_BLINK_GAP_MS, DOUBLE_BLINK_MS);
      later(chance, nextBlinkDelay(Math.random));
    };
    later(chance, nextBlinkDelay(Math.random));
    return () => {
      timers.forEach(clearTimeout);
      svg?.classList.remove("pg-blink");
    };
  }, [svgRef, reduced]);
}
