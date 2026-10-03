import { cn } from "cn";
import type { ReactNode } from "react";

const TONES = {
  plain: "bg-paper-3 text-ink-2",
  warn: "bg-almost-soft text-almost",
  on: "bg-brand-soft text-brand",
} as const;

// The small pill from the mockup.
export function Tag({
  tone = "plain",
  children,
}: {
  tone?: keyof typeof TONES;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-block rounded-pill px-2 text-xs leading-5 font-semibold whitespace-nowrap",
        TONES[tone],
      )}
    >
      {children}
    </span>
  );
}
