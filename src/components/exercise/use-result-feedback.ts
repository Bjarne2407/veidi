"use client";

import { useEffect, useEffectEvent } from "react";

import type { FeedbackState } from "@/components/kit/feedback-badge";

/**
 * Tells the app once when a result arrives, so it can play the kannel note.
 * An effect is the right tool: this is a side effect in the outside world, not derived state.
 * The callback is an effect event, so a new function identity never re-fires it.
 */
export function useResultFeedback(
  state: FeedbackState | undefined,
  onFeedback: ((state: FeedbackState) => void) | undefined,
) {
  const notify = useEffectEvent((next: FeedbackState) => {
    onFeedback?.(next);
  });
  useEffect(() => {
    if (state) notify(state);
  }, [state]);
}
