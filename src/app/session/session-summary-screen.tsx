"use client";

import { useState } from "react";

import { SessionSummary } from "@/components/summary/session-summary";
import { streak } from "@/domain/stats";

import { CONTENT } from "../_learner/content";
import { petalsThisWeek } from "../_learner/home-stats";
import { deviceOffsetMin } from "../_learner/save-gate";
import type { Run } from "./run";
import { sessionTotals } from "./session-totals";

interface Props {
  run: Run;
  onDone: () => void;
  onKeepGoing: () => void;
}

/** The end-of-session summary with this session's numbers and the streak after it. */
export function SessionSummaryScreen({ run, onDone, onKeepGoing }: Props) {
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
  return <SessionSummary {...figures} onDone={onDone} onKeepGoing={onKeepGoing} />;
}
