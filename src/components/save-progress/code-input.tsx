"use client";

import { cn } from "cn";
import { type RefObject, useState } from "react";

import { SAVE_COPY } from "./copy";

export const CODE_LENGTH = 6;

/** Digits only, at most six: "481 516", "481-516" and autofill all end up as "481516". */
function onlyDigits(text: string): string {
  return text.replace(/\D/g, "").slice(0, CODE_LENGTH);
}

interface CodeInputProps {
  digits: string;
  onDigits: (next: string) => void;
  inputRef: RefObject<HTMLInputElement | null>;
  /** All six boxes light up once the code is accepted. */
  done: boolean;
  readOnly: boolean;
  noteId: string;
}

const BOX =
  "border-rule grid h-14.5 place-items-center rounded-tile border-2 text-2xl font-bold " +
  "transition-[border-color,background-color] duration-(--dur)";
// The caret bar is static: globals.css has no blink keyframe yet.
const CARET = "border-brand after:bg-brand after:h-6.5 after:w-0.5 after:content-['']";
const DONE = "border-brand bg-brand-soft motion-safe:animate-badge-pop";

/**
 * Round 5 `.code`: six boxes drawn over one invisible input, so typing, backspace,
 * paste and one-time-code autofill all go through the same field.
 */
export function CodeInput({ digits, onDigits, inputRef, done, readOnly, noteId }: CodeInputProps) {
  const [focused, setFocused] = useState(false);
  return (
    <div className="relative mt-4 grid grid-cols-6 gap-2">
      {Array.from({ length: CODE_LENGTH }, (_, i) => (
        <i
          key={i}
          aria-hidden="true"
          data-testid="code-box"
          style={done ? { animationDelay: `${String(i * 40)}ms` } : undefined}
          className={cn(
            BOX,
            "not-italic",
            digits[i] !== undefined && "border-ink-3",
            focused && !done && i === digits.length && CARET,
            done && DONE,
          )}
        >
          {digits[i] ?? ""}
        </i>
      ))}
      <input
        ref={inputRef}
        value={digits}
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={CODE_LENGTH}
        aria-label={SAVE_COPY.codeLabel}
        aria-describedby={noteId}
        readOnly={readOnly}
        className="absolute inset-0 w-full text-base opacity-0"
        onFocus={() => {
          setFocused(true);
        }}
        onBlur={() => {
          setFocused(false);
        }}
        onChange={(e) => {
          onDigits(onlyDigits(e.target.value));
        }}
        onPaste={(e) => {
          // maxLength would cut "481 516" to "481 51" before onChange sees it.
          e.preventDefault();
          const pasted = e.clipboardData.getData("text").replace(/\D/g, "");
          onDigits(onlyDigits(pasted.length >= CODE_LENGTH ? pasted : digits + pasted));
        }}
      />
    </div>
  );
}
