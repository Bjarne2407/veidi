import { cn } from "cn";
import type { ReactNode } from "react";

export interface SettingsRowProps {
  label: string;
  hint?: string;
  /** The control on the right. */
  children?: ReactNode;
  className?: string;
}

/** Round 5 `.set-row`: a label with an optional small line, and a control on the right. */
export function SettingsRow({ label, hint, children, className }: SettingsRowProps) {
  return (
    <div
      className={cn(
        "flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3 text-left",
        className,
      )}
    >
      <span className="font-semibold">
        {label}
        {hint ? <small className="text-ink-2 block text-xs font-normal">{hint}</small> : null}
      </span>
      {children}
    </div>
  );
}
