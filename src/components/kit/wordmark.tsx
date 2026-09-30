import { cn } from "cn";

import { FlowerPetals } from "@/components/kit/flower-petals";

/** Small 7-petal flower plus "Veidi". Round 5 `.wordmark`. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "text-ink inline-flex items-center gap-1.5 text-xl font-extrabold tracking-[-0.02em]",
        className,
      )}
    >
      <svg
        viewBox="0 0 40 40"
        width={24}
        height={24}
        aria-hidden="true"
        className="overflow-visible"
      >
        <FlowerPetals cx={20} cy={20} r={8.5} filled={7} centerClass="fill-ink" />
      </svg>
      Veidi
    </span>
  );
}
