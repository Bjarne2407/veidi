"use client";

import { useRef, useState } from "react";

import type { GlanceRequest } from "@/components/kit/use-live-eyes";

/**
 * A look for the penguin at the element matching `selector` inside the ref'd root.
 * Call `look()` from an event handler; each call is a new request.
 */
export function useGlance(selector: string) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [glance, setGlance] = useState<GlanceRequest | undefined>();
  return {
    rootRef,
    glance,
    look: () => {
      setGlance({
        target: rootRef.current?.querySelector(selector) ?? null,
        at: performance.now(),
      });
    },
  };
}
