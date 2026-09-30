import { TypingCard, type TypingResult } from "@/components/exercise/typing-card";
import { AudioButton } from "@/components/kit/audio-button";
import type { FeedbackState } from "@/components/kit/feedback-badge";

interface DictationCardProps {
  /** Audio path for the Estonian sentence. */
  audioSrc: string;
  result?: TypingResult | undefined;
  onAnswer: (typed: string) => void;
  onContinue: () => void;
  initialValue?: string;
  onFeedback?: (state: FeedbackState) => void;
}

/** Listen and write what you hear: a large play button, a slow one, and the typing box. */
export function DictationCard({ audioSrc, ...rest }: DictationCardProps) {
  return (
    <TypingCard
      label="Write what you hear"
      prompt={<AudioButton src={audioSrc} size="large" className="mt-3" />}
      {...rest}
    />
  );
}
