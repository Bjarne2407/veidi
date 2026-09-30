import type { ComponentProps, ReactNode } from "react";

import { ExerciseTopBar } from "@/components/exercise/exercise-top-bar";

type ExerciseScreenProps = ComponentProps<typeof ExerciseTopBar> & {
  /** The exercise card. It fills the space under the bar and hosts its own feedback sheet. */
  children: ReactNode;
  /** Height of the screen; the app fills the viewport. */
  className?: string;
};

/** The frame every exercise sits in: the top bar over the card, in one narrow column. */
export function ExerciseScreen({ children, className = "min-h-dvh", ...bar }: ExerciseScreenProps) {
  return (
    <div className={`mx-auto flex w-full max-w-(--w-exercise) flex-col ${className}`}>
      <ExerciseTopBar {...bar} />
      {children}
    </div>
  );
}
