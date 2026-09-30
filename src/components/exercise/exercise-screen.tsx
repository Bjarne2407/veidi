import type { ComponentProps, ReactNode } from "react";

import { ExerciseTopBar } from "@/components/exercise/exercise-top-bar";

type ExerciseScreenProps = ComponentProps<typeof ExerciseTopBar> & {
  /** The exercise card. It fills the space under the bar; its feedback sheet anchors to this screen. */
  children: ReactNode;
  /** Height of the screen; the app fills the viewport. */
  className?: string;
};

/**
 * The frame every exercise sits in: the top bar over the card, in one narrow column.
 * The outer element is `relative` and full width, so the feedback sheet spans the screen
 * (a bar at md and up) while its content stays in the column.
 */
export function ExerciseScreen({ children, className = "min-h-dvh", ...bar }: ExerciseScreenProps) {
  return (
    <div className={`relative flex w-full flex-col ${className}`}>
      <div className="mx-auto flex w-full max-w-(--w-exercise) flex-1 flex-col">
        <ExerciseTopBar {...bar} />
        {children}
      </div>
    </div>
  );
}
