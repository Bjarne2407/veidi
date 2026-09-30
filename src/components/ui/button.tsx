"use client";

import { Button as BaseButton } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

const variants = cva(
  [
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-btn px-5 py-[15px]",
    "text-base leading-[1.2] font-semibold",
    "transition-[transform,background-color,opacity] duration-(--dur-fast) ease-(--ease-out)",
    "active:scale-[0.98] disabled:pointer-events-none disabled:scale-100 disabled:opacity-35",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
  ],
  {
    variants: {
      variant: {
        primary: "bg-ink text-paper hover:bg-ink-hover",
        accent: "bg-brand text-brand-ink hover:bg-brand-hover",
        quiet: "text-ink-2 font-medium hover:bg-paper-2",
      },
      full: { true: "w-full", false: "" },
    },
    defaultVariants: { variant: "primary", full: false },
  },
);

type ButtonProps = BaseButton.Props & VariantProps<typeof variants>;

export function Button({ variant, full, className, ...props }: ButtonProps) {
  return <BaseButton className={cn(variants({ variant, full }), className)} {...props} />;
}
