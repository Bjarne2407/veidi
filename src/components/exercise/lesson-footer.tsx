import { Button } from "@/components/ui/button";

interface LessonFooterProps {
  /** On the first screen there is nothing to go back to. */
  canGoBack: boolean;
  /** On the last screen "Practice these" replaces "Continue". */
  isLast: boolean;
  onBack: () => void;
  onContinue: () => void;
  onPractise: () => void;
}

/** Pinned to the bottom of a new lesson's screen, on every screen. */
export function LessonFooter({
  canGoBack,
  isLast,
  onBack,
  onContinue,
  onPractise,
}: LessonFooterProps) {
  return (
    <div className="bg-paper border-rule sticky bottom-0 flex gap-2 border-t px-4 pt-4 pb-8">
      {canGoBack ? (
        <Button variant="quiet" onClick={onBack}>
          Back
        </Button>
      ) : null}
      <Button variant="accent" className="flex-1" onClick={isLast ? onPractise : onContinue}>
        {isLast ? "Practice these" : "Continue"}
      </Button>
    </div>
  );
}
