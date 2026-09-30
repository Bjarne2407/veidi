"use client";

import { useState } from "react";

import { ShadowingCard } from "@/components/exercise/shadowing-card";

import { AUDIO, CONTENT } from "../_learner/content";
import type { Run } from "./run";
import { SessionSummaryScreen } from "./session-summary-screen";
import { shadowLines } from "./shadow-lines";

/** After the last activity: shadowing one line at a time, then the summary. */
export function SessionEnd({
  run,
  onFinish,
  onKeepGoing,
}: {
  run: Run;
  onFinish: () => void;
  onKeepGoing: () => void;
}) {
  const [lines] = useState(() => shadowLines(CONTENT, run.controller.session(), AUDIO));
  const [at, setAt] = useState(0);
  const line = lines[at];
  if (!line) return <SessionSummaryScreen run={run} onDone={onFinish} onKeepGoing={onKeepGoing} />;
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
