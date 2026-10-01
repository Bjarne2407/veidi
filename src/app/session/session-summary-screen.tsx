"use client";

import { useState } from "react";

import { kannel } from "@/client/sound";
import { InstallSheet } from "@/components/home/install-sheet";
import type { FlightRect } from "@/components/summary/bud-flight";
import { SessionSummary } from "@/components/summary/session-summary";
import { streak } from "@/domain/stats";

import { CONTENT } from "../_learner/content";
import { petalsThisWeek } from "../_learner/home-stats";
import { deviceOffsetMin } from "../_learner/save-gate";
import { installDue, markInstallShown } from "./install-prompt";
import type { Run } from "./run";
import { sessionTotals } from "./session-totals";

interface Props {
  run: Run;
  /** Where the meter's bud was, read once on arrival. Without it there is no flight. */
  flightFrom?: () => FlightRect | undefined;
  onDone: () => void;
  onKeepGoing: () => void;
}

/** The end-of-session summary with this session's numbers and the streak after it. */
export function SessionSummaryScreen({ run, flightFrom, onDone, onKeepGoing }: Props) {
  // Read once on arrival: the session is over, nothing changes under the summary.
  const [figures] = useState(() => {
    const { controller } = run;
    const now = Date.now();
    const offset = deviceOffsetMin(now);
    const state = controller.progress();
    return {
      streakDays: streak(state, now, offset),
      petalsThisWeek: petalsThisWeek(state, now, offset),
      ...sessionTotals(CONTENT, controller.events(), controller.session().lessons),
    };
  });
  const [from] = useState(() => flightFrom?.());
  // Once, in iPhone Safari, after the session: read on arrival like the figures above.
  // It waits for the summary to land (at once without a flight) so it never covers the flight.
  const [installPending, setInstallPending] = useState(installDue);
  const [landed, setLanded] = useState(false);
  const installOpen = installPending && landed;
  const closeInstall = () => {
    markInstallShown();
    setInstallPending(false);
  };
  return (
    <>
      <SessionSummary
        {...figures}
        {...(from ? { flightFrom: from } : {})}
        onLand={() => {
          kannel.playChord();
          setLanded(true);
        }}
        onDone={onDone}
        onKeepGoing={onKeepGoing}
      />
      <InstallSheet open={installOpen} onGotIt={closeInstall} onNotNow={closeInstall} />
    </>
  );
}
