"use client";

import { cn } from "cn";
import { type RefObject, useEffect } from "react";

import { useReducedMotion } from "@/components/kit/use-reduced-motion";

interface AnswerBoxProps {
  value: string;
  onChange: (next: string) => void;
  /** Enter was pressed. The default newline is already prevented. */
  onEnter: () => void;
  inputRef: RefObject<HTMLTextAreaElement | null>;
  /** The graded result. Colours the border; wrong also nudges. */
  state?: "correct" | "almost" | "wrong" | undefined;
  /** After a result the text stays, but can not change. */
  readOnly?: boolean;
  label?: string;
  /** Tighter vertical padding, for the keyboard-open layout. */
  compact?: boolean;
  /** Focus entered or left the field. */
  onFocusChange?: (focused: boolean) => void;
}

/** The field opens ready to type. Pass `false` to leave focus alone. */
export function useFocusOnMount(ref: RefObject<HTMLElement | null>, enabled: boolean | undefined) {
  useEffect(() => {
    if (enabled !== false) ref.current?.focus({ preventScroll: true });
  }, [ref, enabled]);
}

const BORDER = {
  correct: "border-brand",
  almost: "border-almost",
  wrong: "border-wrong",
} as const;

/** The typed answer: two centred lines in a bordered box. Focus keeps the caret in the field. */
export function AnswerBox({
  value,
  onChange,
  onEnter,
  inputRef,
  state,
  readOnly = false,
  label = "Your answer",
  compact = false,
  onFocusChange,
}: AnswerBoxProps) {
  const reduced = useReducedMotion();
  return (
    <div
      className={cn(
        "border-rule rounded-md border-2 px-4 transition-colors duration-(--dur) focus-within:border-brand",
        compact ? "py-2.5" : "py-3.5",
        state && BORDER[state],
        state === "wrong" && !reduced && "animate-nudge",
      )}
    >
      <textarea
        ref={inputRef}
        rows={2}
        value={value}
        readOnly={readOnly}
        placeholder="Type here"
        aria-label={label}
        autoComplete="off"
        autoCapitalize="off"
        autoCorrect="off"
        enterKeyHint="done"
        spellCheck={false}
        onFocus={() => {
          onFocusChange?.(true);
        }}
        onBlur={() => {
          onFocusChange?.(false);
        }}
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
        className="text-ink placeholder:text-ink-3 caret-brand read-only:caret-transparent field-sizing-content block max-h-[5em] min-h-[2.5em] w-full resize-none overflow-y-auto border-0 bg-transparent p-0 text-center text-2xl leading-tight font-semibold tracking-tight outline-none"
      />
    </div>
  );
}
