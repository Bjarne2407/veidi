import type { RefObject } from "react";

import { KeyBadge } from "@/components/kit/key-badge";
import { LetterBar } from "@/components/kit/letter-bar";
import { Button } from "@/components/ui/button";

interface CheckBarProps {
  inputRef: RefObject<HTMLTextAreaElement | HTMLInputElement | null>;
  disabled: boolean;
  onCheck: () => void;
}

/** Sits directly under the answer: letter keys beside Check, only where the pointer is fine (UX10); touch keyboards long-press the letters. Pressing in the bar, Check disabled or not, never steals focus from the field. */
export function CheckBar({ inputRef, disabled, onCheck }: CheckBarProps) {
  return (
    <>
      <div
        role="presentation"
        className="grid gap-2 px-4 py-2 md:flex md:items-center md:justify-between md:px-0"
        // A disabled button has pointer-events none, so the press lands here. Either way the field keeps focus.
        onMouseDown={(e) => {
          e.preventDefault();
        }}
      >
        <div className="pointer-coarse:hidden">
          <LetterBar inputRef={inputRef} />
        </div>
        <Button
          variant="accent"
          full
          disabled={disabled}
          onClick={onCheck}
          className="md:ml-auto md:w-auto md:min-w-40"
        >
          Check
        </Button>
      </div>
      <p className="text-ink-3 hidden px-4 text-xs lg:block lg:px-0">
        <KeyBadge>Enter</KeyBadge> checks and continues
      </p>
    </>
  );
}
