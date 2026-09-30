"use client";

import { useEffect, useRef } from "react";

interface QuizTranscriptHeaderProps {
  title: string;
  /** Shown as "N of M right"; omitted when the dialogue has no questions. */
  score?: { right: number; of: number } | undefined;
}

/** Title and score line. The title takes focus on mount so the new screen is announced. */
export function QuizTranscriptHeader({ title, score }: QuizTranscriptHeaderProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <header className="mb-2 grid gap-0.5 text-center">
      <h1
        ref={headingRef}
        tabIndex={-1}
        className="text-2xl leading-tight font-bold tracking-tight outline-none md:text-3xl"
      >
        {title}
      </h1>
      {score && (
        <p className="text-ink-2">
          {score.right} of {score.of} right
        </p>
      )}
    </header>
  );
}
