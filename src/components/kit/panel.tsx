import { cn } from "cn";
import type { ComponentProps } from "react";

/** A `--paper-2` surface with a large radius. Panels, not borders. */
export function Panel({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("bg-paper-2 rounded-lg px-4 pt-4 pb-6", className)} {...props} />;
}
