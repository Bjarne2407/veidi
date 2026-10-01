import { useCallback, useRef } from "react";

import type { FlightRect } from "@/components/summary/bud-flight";

import { clampRect } from "./clamp-rect";

/**
 * Remembers where the flower meter's bud sat. The meter is gone before the summary renders,
 * so the caller measures from an event handler, while the bud is still on screen.
 */
export function useBudRect() {
  const bud = useRef<SVGSVGElement | null>(null);
  const last = useRef<FlightRect | undefined>(undefined);
  const budRef = useCallback((el: SVGSVGElement | null) => {
    bud.current = el;
  }, []);
  const measure = useCallback(() => {
    const rect = bud.current?.getBoundingClientRect();
    if (rect && rect.width > 0 && rect.height > 0) {
      const { left, top, width, height } = rect;
      last.current = clampRect(
        { left, top, width, height },
        { width: window.innerWidth, height: window.innerHeight },
      );
    }
  }, []);
  const lastRect = useCallback(() => last.current, []);
  return { budRef, measure, lastRect };
}
