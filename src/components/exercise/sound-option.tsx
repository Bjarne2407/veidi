import { cn } from "cn";

import { KeyBadge } from "@/components/kit/key-badge";

interface SoundOptionProps {
  et: string;
  en: string;
  /** The key that picks it on desktop, shown as a badge. */
  keyLabel: string;
  /** `right`: the correct pick, filled. `miss`: a wrong pick. `reveal`: the right word after a miss. */
  state?: "right" | "miss" | "reveal" | undefined;
  /** After a pick, taps do nothing. */
  answered: boolean;
  onPick: () => void;
}

/** One of the two words in a sound drill: the Estonian word large, English below. */
export function SoundOption({ et, en, keyLabel, state, answered, onPick }: SoundOptionProps) {
  return (
    <button
      type="button"
      aria-disabled={answered}
      data-state={state}
      onClick={onPick}
      className={cn(
        "bg-paper-2 text-ink relative grid gap-0.5 rounded-md px-2 py-[22px] transition-colors duration-(--dur) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        !answered && "lg:hover:bg-paper-3",
        state === "right" && "bg-brand text-brand-ink animate-pop-in",
        state === "miss" && "bg-wrong-soft text-wrong animate-nudge",
        state === "reveal" && "ring-brand ring-3 ring-inset",
      )}
    >
      <KeyBadge
        className={cn(
          "absolute top-2.5 left-2.5 hidden lg:block",
          (state === "right" || state === "miss") && "border-current text-inherit",
        )}
      >
        {keyLabel}
      </KeyBadge>
      <b className="text-2xl leading-[1.1] font-bold tracking-tight">{et}</b>
      <span className={cn("text-sm", state === "right" ? "opacity-85" : "text-ink-2")}>{en}</span>
    </button>
  );
}
