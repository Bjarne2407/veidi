"use client";

import { cn } from "cn";
import { type KeyboardEvent, useId, useRef } from "react";

import { MinutesOption } from "@/components/home/minutes-option";

export type Minutes = 5 | 10 | 15 | "open";

/** What a new learner gets. The caller applies it; the picker is controlled. */
export const DEFAULT_MINUTES: Minutes = 10;

const OPTIONS: readonly { value: Minutes; big: string; small: string; name: string }[] = [
  { value: 5, big: "5", small: "min", name: "5 minutes" },
  { value: 10, big: "10", small: "min", name: "10 minutes" },
  { value: 15, big: "15", small: "min", name: "15 minutes" },
  { value: "open", big: "Open", small: "no limit", name: "Open, no limit" },
];

export interface MinutesPickerProps {
  value: Minutes;
  onChange: (value: Minutes) => void;
  /** "How long today?" on home, "Usual length" in settings. */
  label: string;
  className?: string;
  /** Tighter buttons, for settings rows. */
  compact?: boolean;
  labelClassName?: string;
}

/** Round 5 `.seg`: a radiogroup of session lengths. Arrow keys move and select. */
export function MinutesPicker({
  value,
  onChange,
  label,
  className,
  compact,
  labelClassName,
}: MinutesPickerProps) {
  const labelId = useId();
  const radiosRef = useRef<(HTMLButtonElement | null)[]>([]);

  const move = (e: KeyboardEvent, from: number) => {
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : -1;
    if (!["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"].includes(e.key)) return;
    e.preventDefault();
    const next = (from + step + OPTIONS.length) % OPTIONS.length;
    const option = OPTIONS[next];
    if (!option) return;
    onChange(option.value);
    radiosRef.current[next]?.focus();
  };

  return (
    <>
      <p id={labelId} className={cn("text-ink-3 mt-6 mb-2 text-sm", labelClassName)}>
        {label}
      </p>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        className={cn("bg-paper-2 mb-3 grid grid-cols-4 gap-1 rounded-btn p-1", className)}
      >
        {OPTIONS.map((o, i) => (
          <MinutesOption
            key={String(o.value)}
            ref={(el) => {
              radiosRef.current[i] = el;
            }}
            big={o.big}
            small={o.small}
            name={o.name}
            {...(compact ? { compact } : {})}
            checked={o.value === value}
            onSelect={() => {
              onChange(o.value);
            }}
            onKeyDown={(e) => {
              move(e, i);
            }}
          />
        ))}
      </div>
    </>
  );
}
