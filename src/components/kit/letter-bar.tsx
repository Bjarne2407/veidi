"use client";

import type { RefObject } from "react";

const LETTERS = ["õ", "ä", "ö", "ü", "š", "ž"] as const;

type Field = HTMLInputElement | HTMLTextAreaElement;

// Writes through the native setter and fires `input`, so a React-controlled
// field gets its normal onChange and never resets the caret itself.
function insertAt(field: Field, letter: string) {
  const start = field.selectionStart ?? field.value.length;
  const end = field.selectionEnd ?? start;
  const proto = field instanceof HTMLTextAreaElement ? HTMLTextAreaElement : HTMLInputElement;
  const descriptor = Object.getOwnPropertyDescriptor(proto.prototype, "value");
  descriptor?.set?.call(field, field.value.slice(0, start) + letter + field.value.slice(end));
  field.dispatchEvent(new Event("input", { bubbles: true }));
  field.focus();
  field.setSelectionRange(start + letter.length, start + letter.length);
}

/** õ ä ö ü š ž keys for a typed answer. Pass a ref to the input or textarea. */
export function LetterBar({ inputRef }: { inputRef: RefObject<Field | null> }) {
  return (
    <div className="flex justify-center gap-2">
      {LETTERS.map((letter) => (
        <button
          key={letter}
          type="button"
          aria-label={`Insert ${letter}`}
          // Keep focus (and the caret) in the field.
          onMouseDown={(e) => {
            e.preventDefault();
          }}
          onClick={() => {
            if (inputRef.current) insertAt(inputRef.current, letter);
          }}
          className="bg-paper-2 text-ink rounded-tile active:bg-brand-soft h-11 w-11 text-xl font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {letter}
        </button>
      ))}
    </div>
  );
}
