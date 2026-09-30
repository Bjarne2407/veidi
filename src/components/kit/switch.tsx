"use client";

import { Switch as BaseSwitch } from "@base-ui/react/switch";
import { cn } from "cn";

interface SwitchProps {
  /** The accessible name, e.g. "Sounds". */
  label: string;
  checked?: boolean;
  defaultChecked?: boolean;
  disabled?: boolean;
  onChange?: (checked: boolean) => void;
  className?: string;
}

/** 52 by 32 track, 26 px thumb. Brand when on. */
export function Switch({ label, onChange, className, ...props }: SwitchProps) {
  return (
    <BaseSwitch.Root
      aria-label={label}
      onCheckedChange={(checked) => {
        onChange?.(checked);
      }}
      className={cn(
        "bg-paper-3 data-checked:bg-brand relative inline-flex h-8 w-13 shrink-0 items-center rounded-pill border-0 p-[3px]",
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
}
