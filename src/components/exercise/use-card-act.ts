import { useState } from "react";

interface CardActOptions {
  /** The caller has graded the answer: the next press continues. */
  checked: boolean;
  /** There is something to check. */
  ready: boolean;
  onSubmit: () => void;
  onContinue: () => void;
  onDontKnow: (() => void) | undefined;
  onCantListen?: (() => void) | undefined;
}

/**
 * What Enter and Check do. Locked from the first check or "I don't know", so a second Enter or tap
 * before `result` arrives is ignored. `dontKnow` and `cantListen` (which also lock) are the handlers for the card's links: undefined
 * without the callback or once locked.
 */
export function useCardAct({
  checked,
  ready,
  onSubmit,
  onContinue,
  onDontKnow,
  onCantListen,
}: CardActOptions) {
  const [submitted, setSubmitted] = useState(false);
  const locked = checked || submitted;
  const act = () => {
    if (checked) onContinue();
    else if (ready && !locked) {
      setSubmitted(true);
      onSubmit();
    }
  };
  const dontKnow =
    onDontKnow && !locked
      ? () => {
          setSubmitted(true);
          onDontKnow();
        }
      : undefined;
  // Locked like the others: nothing can be answered under the listening-off sheet.
  const cantListen =
    onCantListen && !locked
      ? () => {
          setSubmitted(true);
          onCantListen();
        }
      : undefined;
  return { locked, act, dontKnow, cantListen };
}
