"use client";

import { useState, useSyncExternalStore } from "react";

import { TypingCard, type TypingResult } from "@/components/exercise/typing-card";
import { AudioButton } from "@/components/kit/audio-button";
import type { FeedbackState } from "@/components/kit/feedback-badge";

interface DictationCardProps {
  /** Audio path for the Estonian sentence. */
  audioSrc: string;
  result?: TypingResult | undefined;
  onAnswer: (typed: string) => void;
  onContinue: () => void;
  initialValue?: string;
  onFeedback?: (state: FeedbackState) => void;
  onDontKnow?: () => void;
  onCantListen?: () => void;
}

// Phone is up to 767 px; `md:` starts at 768 px.
const PHONE = "(max-width: 767px)";

function subscribePhone(onChange: () => void) {
  const mq = window.matchMedia(PHONE);
  mq.addEventListener("change", onChange);
  return () => {
    mq.removeEventListener("change", onChange);
  };
}

function usePhone(): boolean {
  return useSyncExternalStore(
    subscribePhone,
    () => window.matchMedia(PHONE).matches,
    () => false,
  );
}

/**
 * Listen and write what you hear: a large play button, a slow one, and the typing box.
 * On a phone the prompt panel shrinks to one row while the box has focus (the keyboard is open).
 * Keyed by the caller with the item id, so state starts fresh for each item.
 */
export function DictationCard({ audioSrc, ...rest }: DictationCardProps) {
  const [focused, setFocused] = useState(false);
  const phone = usePhone();
  const compact = focused && phone;
  return (
    <TypingCard
      autoFocus={false}
      label="Write what you hear"
      prompt={
        <AudioButton
          src={audioSrc}
          size={compact ? "medium" : "large"}
          keepFocus={compact}
          {...(compact ? {} : { className: "mt-3" })}
        />
      }
      compact={compact}
      onFocusChange={setFocused}
      {...rest}
    />
  );
}
