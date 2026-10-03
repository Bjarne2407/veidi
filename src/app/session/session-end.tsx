"use client";

import { useState } from "react";

import { useDeviceSettings } from "@/client/use-device-settings";
import { ShadowingCard } from "@/components/exercise/shadowing-card";
import type { FlightRect } from "@/components/summary/bud-flight";

import { AUDIO, CONTENT } from "../_learner/content";
import { canNowSay } from "./can-now-say";
import { CanNowSayScreen } from "./can-now-say-screen";
import type { Run } from "./run";
import { SessionSummaryScreen } from "./session-summary-screen";
import { shadowLines } from "./shadow-lines";

/** After the last activity: shadowing one line at a time, then the summary. */
export function SessionEnd({
  run,
  flightFrom,
  onFinish,
  onKeepGoing,
}: {
  run: Run;
  /** Where the meter's bud was, read once when the summary opens. */
  flightFrom?: () => FlightRect | undefined;
  onFinish: () => void;
  /** Without it the summary has no "Keep going". */
  onKeepGoing?: () => void;
}) {
  const { settings } = useDeviceSettings();
  const [lines] = useState(() => shadowLines(CONTENT, run.controller.session(), AUDIO));
  const [at, setAt] = useState(0);
  // Read once: the session is over, and the answers it holds do not change.
  const [lessons] = useState(() =>
    canNowSay(CONTENT, run.controller.session(), run.controller.events()),
  );
  const line = lines[at];
  const saying = lessons[at - lines.length];
  if (!line && saying)
    return (
      <main>
        <CanNowSayScreen
          key={saying.lesson.id}
          {...saying}
          onContinue={() => {
            setAt(at + 1);
          }}
        />
      </main>
    );
  if (!line)
    return (
      <SessionSummaryScreen
        run={run}
        {...(flightFrom ? { flightFrom } : {})}
        onDone={onFinish}
        {...(onKeepGoing ? { onKeepGoing } : {})}
      />
    );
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
