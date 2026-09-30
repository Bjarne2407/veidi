"use client";

import type { ReactNode } from "react";

import { ExerciseScreen } from "@/components/exercise/exercise-screen";

const noop = () => undefined;

/** Client wrapper so the server page can frame a card with the top bar and its callbacks. */
export function ExerciseScreenDemo({
  progress,
  offline,
  children,
}: {
  progress: number;
  offline?: boolean;
  children?: ReactNode;
}) {
  return (
    <ExerciseScreen
      progress={progress}
      minutes={6}
      offline={offline ?? false}
      onEnd={noop}
      onReport={noop}
      className="min-h-200"
    >
      {children}
    </ExerciseScreen>
  );
}
