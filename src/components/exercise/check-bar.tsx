import type { RefObject } from "react";

import { KeyBadge } from "@/components/kit/key-badge";
import { LetterBar } from "@/components/kit/letter-bar";
import { Button } from "@/components/ui/button";

interface CheckBarProps {
  inputRef: RefObject<HTMLTextAreaElement | HTMLInputElement | null>;
  disabled: boolean;
  onCheck: () => void;
}

/** Letter keys above Check, sitting over the phone keyboard. Neither steals focus from the field. */
export function CheckBar({ inputRef, disabled, onCheck }: CheckBarProps) {
  return (
    <>
      <div className="grid gap-2 px-3 py-2 lg:flex lg:items-center lg:justify-between lg:px-0">
        <LetterBar inputRef={inputRef} />
        <Button
          variant="accent"
          full
          disabled={disabled}
          onMouseDown={(e) => {
            e.preventDefault();
          }}
          onClick={onCheck}
          className="lg:w-auto lg:min-w-40"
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
