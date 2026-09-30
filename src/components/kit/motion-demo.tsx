"use client";

import { useState } from "react";

import { FeedbackBadge, type FeedbackState } from "@/components/kit/feedback-badge";
import { StreakFlower } from "@/components/kit/streak-flower";
import { useNudge } from "@/components/kit/use-nudge";
import { vibrate } from "@/components/kit/vibrate";

const STATES: FeedbackState[] = ["correct", "almost", "wrong"];
const replayBtn = "border-rule text-ink min-h-11 rounded-btn border-2 px-4 font-semibold";

function NudgeSample() {
  const nudge = useNudge();
  return (
    <div className="flex items-center gap-3">
      <div
        onAnimationEnd={nudge.onAnimationEnd}
        className={`border-wrong text-wrong rounded-md border-2 px-4 py-3 ${nudge.className}`}
      >
        Sample answer
      </div>
      <button
        type="button"
        className={replayBtn}
        onClick={() => {
          nudge.play();
          vibrate("wrong");
        }}
      >
        Nudge
      </button>
    </div>
  );
}

/** Kit-only demo of the feedback motion. */
export function MotionDemo() {
  const [run, setRun] = useState(0);
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-3">
        {STATES.map((s) => (
          <FeedbackBadge key={`${s}-${String(run)}`} state={s} />
        ))}
        <button
          type="button"
          className={replayBtn}
          onClick={() => {
            setRun((n) => n + 1);
            vibrate("correct");
          }}
        >
          Replay
        </button>
      </div>
      <NudgeSample />
      <div className="flex items-end gap-3">
        <StreakFlower key={run} filled={4} bloomIndex={3} size={64} />
        <button
          type="button"
          className={replayBtn}
          onClick={() => {
            setRun((n) => n + 1);
          }}
        >
          Replay bloom
        </button>
      </div>
    </div>
  );
}
