"use client";

import { cn } from "cn";
import Link from "next/link";

// Buttons with aria-pressed, as in the mockup; the pressed one is raised. With `hrefs` the
// options are links instead (the chosen one has aria-current) and `onChange` is not used,
// so a Server Component can pass plain data.
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  hrefs,
  label,
}: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange?: (value: T) => void;
  hrefs?: Readonly<Record<T, string>>;
  label?: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="bg-paper-3 inline-flex gap-0.5 rounded-sm p-[3px]"
    >
      {options.map((o) => {
        const classes = cn(
          "relative min-h-8 rounded-[9px] before:absolute before:-inset-y-1.5 before:inset-x-0 before:content-[''] px-2.5 py-1 text-sm font-semibold",
          o.value === value ? "bg-paper text-ink" : "text-ink-2",
        );
        if (hrefs) {
          return (
            <Link
              key={o.value}
              href={hrefs[o.value]}
              aria-current={o.value === value ? "true" : undefined}
              className={cn(classes, "inline-flex items-center")}
            >
              {o.label}
            </Link>
          );
        }
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={o.value === value}
            onClick={() => {
              onChange?.(o.value);
            }}
            className={classes}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
