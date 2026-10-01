"use client";

import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";

import { createSessionController } from "@/client/session-controller";
import { kannel } from "@/client/sound";
import { deviceSettings } from "@/client/use-device-settings";
import type { UseProgress } from "@/client/use-progress";
import type { Minutes } from "@/components/home/minutes-picker";
import { vibrate } from "@/components/kit/vibrate";
import type { ProgressState } from "@/contracts/progress";

import { afterSessionHref } from "../_learner/after-session";
import { CONTENT } from "../_learner/content";
import { deviceOffsetMin } from "../_learner/save-gate";
import { fromMinutes } from "../_learner/use-minutes";
import { itemsById } from "./card-model";
import type { Run } from "./run";
import { SessionEnd } from "./session-end";
import { sessionProgress } from "./session-progress";
import { SessionShell } from "./session-shell";
import { SessionStep } from "./session-step";
import { useBudRect } from "./use-bud-rect";

const ITEMS = itemsById(CONTENT);
const MINUTE_MS = 60_000;

interface SessionLoopProps {
  progress: UseProgress;
  minutes: Minutes;
  isGuest: boolean;
}

interface RoundProps extends SessionLoopProps {
  /** The progress this round plans from: the loaded state, or where the last round ended. */
  start: ProgressState;
  onKeepGoing: (ended: ProgressState) => void;
}

/**
 * Runs one session. The controller is a mutable object held for the whole round; `tick` (with the
 * time of the last move) re-renders after each activity change.
 */
function SessionRound({ progress, start, minutes, isGuest, onKeepGoing }: RoundProps) {
  const router = useRouter();
  const [controller] = useState(() =>
    createSessionController({
      content: CONTENT,
      progress: start,
      minutes: fromMinutes(minutes),
      record: progress.record,
      now: Date.now,
      offsetMin: () => deviceOffsetMin(Date.now()),
      kannel,
      onFeedback: ({ isCorrect }) => {
        if (deviceSettings().vibration) vibrate(isCorrect ? "correct" : "wrong");
      },
    }),
  );
  const [tick, setTick] = useState(() => ({ n: 0, at: Date.now() }));
  const { budRef, measure, lastRect } = useBudRect();
  const refresh = useCallback(() => {
    const at = Date.now();
    measure();
    setTick((t) => ({ n: t.n + 1, at }));
  }, [measure]);
  const run: Run = useMemo(() => ({ controller, refresh }), [controller, refresh]);
  const activity = controller.current();
  const spent = Math.floor((tick.at - controller.session().startMs) / MINUTE_MS);
  return (
    <SessionShell onGesture={kannel.unlock}>
      {activity ? (
        <SessionStep
          key={tick.n}
          activity={activity}
          item={activity.kind === "card" ? ITEMS.get(activity.id) : undefined}
          run={run}
          minutes={spent}
          budRef={budRef}
          progress={sessionProgress(controller.session(), controller.events(), tick.at)}
          onEnd={() => {
            controller.end();
            router.push(afterSessionHref(isGuest));
          }}
        />
      ) : (
        <SessionEnd
          run={run}
          flightFrom={lastRect}
          onFinish={() => {
            router.push(afterSessionHref(isGuest));
          }}
          onKeepGoing={() => {
            onKeepGoing(controller.progress());
          }}
        />
      )}
    </SessionShell>
  );
}

/** Runs sessions back to back: "keep going" starts a fresh round from where the last one ended. */
export function SessionLoop(props: SessionLoopProps) {
  const [round, setRound] = useState({ n: 0, start: props.progress.state });
  return (
    <SessionRound
      key={round.n}
      {...props}
      start={round.start}
      onKeepGoing={(ended) => {
        setRound((r) => ({ n: r.n + 1, start: ended }));
      }}
    />
  );
}
