"use client";

import { cn } from "cn";
import type { RefObject } from "react";

import { useReducedMotion } from "@/components/kit/use-reduced-motion";

interface GapInputProps {
  value: string;
  onChange: (next: string) => void;
  onEnter: () => void;
  inputRef: RefObject<HTMLInputElement | null>;
  state?: "correct" | "almost" | "wrong" | undefined;
  readOnly?: boolean;
}

const LINE = {
  correct: "border-brand text-brand",
  almost: "border-almost",
  wrong: "border-wrong text-wrong",
} as const;

/** The missing word, inline in the sentence: a bottom border only. */
export function GapInput({ value, onChange, onEnter, inputRef, state, readOnly }: GapInputProps) {
  const reduced = useReducedMotion();
  return (
    <input
      ref={inputRef}
      value={value}
      readOnly={readOnly}
      aria-label="Missing word"
      autoComplete="off"
      autoCapitalize="off"
      autoCorrect="off"
      enterKeyHint="done"
      spellCheck={false}
      // At least the mockup's 5.2ch, wider for longer words.
      style={{ width: `${String(Math.max(5.2, value.length + 1))}ch` }}
      onChange={(e) => {
        onChange(e.target.value);
      }}
      onKeyDown={(e) => {
        // An Enter that commits an IME composition is not a check. Safari reports it with keyCode 229 after compositionend.
        // eslint-disable-next-line @typescript-eslint/no-deprecated -- keyCode 229 is the only signal Safari gives
        if (e.key !== "Enter" || e.nativeEvent.isComposing || e.keyCode === 229) return;
        e.preventDefault();
        onEnter();
      }}
      className={cn(
        "border-rule text-ink caret-brand focus:border-brand read-only:caret-transparent rounded-none border-0 border-b-[3px] bg-transparent px-0.5 pt-3 -mt-3 text-center font-bold outline-none transition-colors duration-(--dur)",
        state && LINE[state],
        state === "wrong" && !reduced && "animate-nudge",
      )}
    />
  );
}
