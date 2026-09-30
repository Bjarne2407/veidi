import { cn } from "cn";
import type { ReactNode } from "react";

/** Small outlined key cap for shortcut hints. The screens show it on desktop only. */
export function KeyBadge({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd
      className={cn(
        "border-rule text-ink-2 rounded-[6px] border-[1.5px] border-b-[3px] px-1.5 py-0.5 text-[11px] leading-none font-semibold not-italic",
        className,
      )}
    >
      {children}
    </kbd>
  );
}
