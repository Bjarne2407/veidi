"use client";

import { useState } from "react";

import { kannel } from "@/client/sound";
import { InstallSheet } from "@/components/home/install-sheet";
import type { FlightRect } from "@/components/summary/bud-flight";
import { SessionSummary } from "@/components/summary/session-summary";
import type { PetalState } from "@/components/summary/summary-streak";
import type { ProgressEvent } from "@/contracts/events";
import type { ProgressState } from "@/contracts/progress";
import { dayKey } from "@/domain/days";
import { PETAL_MS, streak } from "@/domain/stats";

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
  /** Without it the summary has no "Keep going" (nothing to start). */
  onKeepGoing?: () => void;
}

const MINUTE_MS = 60_000;

/** Is today's petal new in this session, there before it, or still a few minutes away? */
function petalState(
  state: ProgressState,
  events: readonly ProgressEvent[],
  now: number,
  offset: number,
): PetalState {
  const today = dayKey(now, offset);
  const practiceMs = state.days[today]?.practiceMs ?? 0;
  if (practiceMs < PETAL_MS)
    return { kind: "none", minutesLeft: Math.ceil((PETAL_MS - practiceMs) / MINUTE_MS) };
  const sessionMs = events.reduce(
    (sum, e) => (e.kind === "time" && dayKey(e.at, e.offsetMin) === today ? sum + e.data.ms : sum),
    0,
  );
  return practiceMs - sessionMs < PETAL_MS ? { kind: "now" } : { kind: "earlier" };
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
      petal: petalState(state, controller.events(), now, offset),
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
  // Without a new petal there is no flight to wait for.
  const installOpen = installPending && (landed || figures.petal.kind !== "now");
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
        {...(onKeepGoing ? { onKeepGoing } : {})}
      />
      <InstallSheet open={installOpen} onGotIt={closeInstall} onNotNow={closeInstall} />
    </>
  );
}
