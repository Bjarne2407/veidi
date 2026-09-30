"use client";

import { useEffect, useRef } from "react";

interface QuizQuestionHeaderProps {
  /** Zero-based. */
  index: number;
  of: number;
  question: string;
}

/** Progress line and question. The question takes focus on mount so the new screen is announced. */
export function QuizQuestionHeader({ index, of, question }: QuizQuestionHeaderProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <header className="grid gap-1 text-center">
      <p className="text-ink-3 text-sm">
        Question {index + 1} of {of}
      </p>
      <h1
        ref={headingRef}
        tabIndex={-1}
        className="text-2xl leading-tight font-bold tracking-tight outline-none"
      >
        {question}
      </h1>
    </header>
  );
}
