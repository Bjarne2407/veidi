"use client";

import { useState } from "react";

import { useDeviceSettings } from "@/client/use-device-settings";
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
  const { settings } = useDeviceSettings();
  const [lines] = useState(() => shadowLines(CONTENT, run.controller.session(), AUDIO));
  const [at, setAt] = useState(0);
  const line = lines[at];
  if (!line) return <SessionSummaryScreen run={run} onDone={onFinish} onKeepGoing={onKeepGoing} />;
  return (
    <main>
      <ShadowingCard
        key={line.et}
        line={line}
        autoplay={settings.autoPlay}
        onDone={() => {
          setAt(at + 1);
        }}
      />
    </main>
  );
}
