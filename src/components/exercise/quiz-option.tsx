import { cn } from "cn";

import { FeedbackBadge } from "@/components/kit/feedback-badge";

interface QuizOptionProps {
  text: string;
  /** `right`: the correct option, filled. `miss`: the learner's wrong pick. */
  state?: "right" | "miss" | undefined;
  /** After a pick, taps do nothing. */
  answered: boolean;
  onPick: () => void;
}

/**
 * One answer of a listening question. Same states as the sound drill's cards,
 * but a single English line, so it is a full-width row rather than a big word.
 */
export function QuizOption({ text, state, answered, onPick }: QuizOptionProps) {
  return (
    <button
      type="button"
      aria-disabled={answered}
      data-state={state}
      onClick={onPick}
      className={cn(
        "bg-paper-2 text-ink flex min-h-14 items-center justify-between gap-3 w-full rounded-md px-4 py-3.5 text-left text-lg font-semibold transition-colors duration-(--dur) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        !answered && "lg:hover:bg-paper-3",
        state === "right" && "bg-brand text-brand-ink animate-pop-in",
        state === "miss" && "bg-wrong-soft text-wrong animate-nudge",
      )}
    >
      <span>{text}</span>
      {state === "right" && <FeedbackBadge state="correct" />}
      {state === "miss" && <FeedbackBadge state="wrong" />}
    </button>
  );
}
