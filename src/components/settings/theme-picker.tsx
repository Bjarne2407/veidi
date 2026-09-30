"use client";

import { type KeyboardEvent, useRef } from "react";

import { MinutesOption } from "@/components/home/minutes-option";

export type Theme = "system" | "light" | "dark";

const OPTIONS: readonly { value: Theme; label: string }[] = [
  { value: "system", label: "Auto" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

export interface ThemePickerProps {
  value: Theme;
  onChange: (value: Theme) => void;
}

/** Round 5 `.seg.three`: Auto, Light, Dark. Arrow keys move and select, like the minutes picker. */
export function ThemePicker({ value, onChange }: ThemePickerProps) {
  const radiosRef = useRef<(HTMLButtonElement | null)[]>([]);

  const move = (e: KeyboardEvent, from: number) => {
    if (!["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"].includes(e.key)) return;
    e.preventDefault();
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : -1;
    const next = (from + step + OPTIONS.length) % OPTIONS.length;
    const option = OPTIONS[next];
    if (!option) return;
    onChange(option.value);
    radiosRef.current[next]?.focus();
  };

  return (
    <div
      role="radiogroup"
      aria-label="Theme"
      className="bg-paper grid grid-cols-3 gap-1 rounded-btn p-1"
    >
      {OPTIONS.map((o, i) => (
        <MinutesOption
          key={o.value}
          ref={(el) => {
            radiosRef.current[i] = el;
          }}
          big={o.label}
          compact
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
  );
}
