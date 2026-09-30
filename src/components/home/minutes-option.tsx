"use client";

import { cn } from "cn";
import type { KeyboardEvent, Ref } from "react";

export interface MinutesOptionProps {
  big: string;
  small?: string;
  /** Accessible name when the visible parts read badly together, e.g. "10 minutes". */
  name?: string;
  /** Tighter vertical padding, for settings rows. Still 44 px tall. */
  compact?: boolean;
  checked: boolean;
  onSelect: () => void;
  onKeyDown: (e: KeyboardEvent) => void;
  ref: Ref<HTMLButtonElement>;
}

/** One radio in the minutes picker. Roving tabindex: only the checked one is tabbable. */
export function MinutesOption({
  big,
  small,
  name,
  compact,
  checked,
  onSelect,
  onKeyDown,
  ref,
}: MinutesOptionProps) {
  return (
    <button
      ref={ref}
      type="button"
      role="radio"
      aria-checked={checked}
      aria-label={name}
      tabIndex={checked ? 0 : -1}
      onClick={onSelect}
      onKeyDown={onKeyDown}
      className={cn(
        "min-h-11 rounded-tile font-semibold",
        compact ? "py-2" : "py-3 md:py-4",
        "transition-colors duration-(--dur-fast) ease-(--ease-out)",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        checked ? "bg-brand text-brand-ink" : "text-ink-2",
      )}
    >
      <b className="block text-lg leading-[1.1] md:text-xl">{big}</b>
      {small ? (
        <small className={cn("text-xs font-medium", checked && "opacity-90")}>{small}</small>
      ) : null}
    </button>
  );
}
