import { cn } from "cn";
import type { ComponentProps } from "react";

const TILE =
  "bg-paper text-ink rounded-tile tile-edge min-h-11 px-4 py-2 text-2xl font-semibold " +
  "transition-transform duration-(--dur-fast) ease-(--ease-out) " +
  "hover:tile-edge-hover active:translate-y-0.5 active:tile-edge-pressed " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/** A tappable word. White on paper, with a ring and a 3 px bottom edge. */
export function WordTile({ className, type = "button", ...props }: ComponentProps<"button">) {
  return <button type={type} className={cn(TILE, className)} {...props} />;
}
