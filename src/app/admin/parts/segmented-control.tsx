"use client";

import { cn } from "cn";

// Buttons with aria-pressed, as in the mockup; the pressed one is raised.
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  label?: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="bg-paper-3 inline-flex gap-0.5 rounded-sm p-[3px]"
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => {
            onChange(o.value);
          }}
          className={cn(
            "relative min-h-8 rounded-[9px] before:absolute before:-inset-y-1.5 before:inset-x-0 before:content-[''] px-2.5 py-1 text-sm font-semibold",
            o.value === value ? "bg-paper text-ink" : "text-ink-2",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
