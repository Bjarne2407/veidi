"use client";

import { Switch as BaseSwitch } from "@base-ui/react/switch";
import { cn } from "cn";
import type { ReactNode } from "react";

interface SwitchProps {
  /** The accessible name, e.g. "Sounds". */
  label: string;
  checked?: boolean;
  defaultChecked?: boolean;
  disabled?: boolean;
  onChange?: (checked: boolean) => void;
  className?: string;
  /** Visible row text. Wraps the switch in a <label>, so clicking the text toggles it. */
  children?: ReactNode;
}

/** 52 by 32 track, 26 px thumb, 44 px hit area. Brand when on. */
export function Switch({ label, onChange, className, children, ...props }: SwitchProps) {
  const root = (
    <BaseSwitch.Root
      aria-label={label}
      onCheckedChange={(checked) => {
        onChange?.(checked);
      }}
      className={cn(
        "bg-paper-3 data-checked:bg-brand relative before:absolute before:-inset-y-1.5 before:inset-x-0 before:content-[''] inline-flex h-8 w-13 shrink-0 items-center rounded-pill border-0 p-[3px]",
        "transition-colors duration-(--dur) data-disabled:opacity-50",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        className,
      )}
      {...props}
    >
      <BaseSwitch.Thumb
        className={cn(
          "bg-paper data-checked:bg-brand-ink block size-[26px] rounded-pill",
          "transition-transform duration-(--dur) ease-(--ease-out) data-checked:translate-x-5",
        )}
      />
    </BaseSwitch.Root>
  );
  if (children === undefined) return root;
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3">
      {children}
      {root}
    </label>
  );
}
