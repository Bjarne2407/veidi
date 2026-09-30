"use client";

import { useState } from "react";

import { ShadowingCard } from "@/components/exercise/shadowing-card";

import { AUDIO, CONTENT } from "../_learner/content";
import type { Run } from "./run";
import { shadowLines } from "./shadow-lines";
import { SummaryPlaceholder } from "./summary-placeholder";

/** After the last activity: shadowing one line at a time, then the summary. */
export function SessionEnd({ run, onFinish }: { run: Run; onFinish: () => void }) {
  const [lines] = useState(() => shadowLines(CONTENT, run.controller.session(), AUDIO));
  const [at, setAt] = useState(0);
  const line = lines[at];
  if (!line) return <SummaryPlaceholder onContinue={onFinish} />;
  return (
    <ShadowingCard
      key={line.et}
      line={line}
      onDone={() => {
        setAt(at + 1);
      }}
    />
  );
}
