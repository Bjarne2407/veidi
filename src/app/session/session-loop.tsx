"use client";

import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";

import { createSessionController, type SessionController } from "@/client/session-controller";
import { kannel } from "@/client/sound";
import { deviceSettings, useDeviceSettings } from "@/client/use-device-settings";
import type { UseProgress } from "@/client/use-progress";
import { vibrate } from "@/components/kit/vibrate";
import type { ProgressState } from "@/contracts/progress";
import type { SessionKind } from "@/domain/planner";

import { afterSessionHref } from "../_learner/after-session";
import { CONTENT } from "../_learner/content";
import { deviceOffsetMin } from "../_learner/save-gate";
import { itemsById } from "./card-model";
import type { Run } from "./run";
import { SessionEnd } from "./session-end";
import { keepGoingKind, kindLabel } from "./session-kind";
import { sessionProgress, testCount } from "./session-progress";
import { SessionShell } from "./session-shell";
import { SessionStep } from "./session-step";
import { testIntroHref } from "./test-intro";
import { useBudRect } from "./use-bud-rect";

const ITEMS = itemsById(CONTENT);
const MINUTE_MS = 60_000;

interface SessionLoopProps {
  progress: UseProgress;
  /** The first round's kind; "keep going" picks the next one's. */
  kind: SessionKind;
  isGuest: boolean;
}

interface RoundProps extends SessionLoopProps {
  /** The progress this round plans from: the loaded state, or where the last round ended. */
  start: ProgressState;
  onKeepGoing: (ended: ProgressState, kind: SessionKind) => void;
}

// A round's controller: the real clock, the device's offset, sound and vibration.
function controllerFor(
  record: UseProgress["record"],
  start: ProgressState,
  kind: SessionKind,
  turnListeningOff: () => void,
) {
  return createSessionController({
    content: CONTENT,
    progress: start,
    kind,
    record,
    now: Date.now,
    offsetMin: () => deviceOffsetMin(Date.now()),
    kannel,
    listening: deviceSettings().listening,
    onListeningOff: turnListeningOff,
    onFeedback: ({ isCorrect }) => {
      if (deviceSettings().vibration) vibrate(isCorrect ? "correct" : "wrong");
    },
  });
}

// The top bar's name of the round: a test names its unit.
const labelOf = (kind: SessionKind): string =>
  kind.kind === "test" ? `Unit ${String(kind.unit)} test` : kindLabel(kind);

// What a test round's result needs: "Start unit {n}" opens a lesson through the URL,
// "Test out of unit {n}" opens that test-out's intro. Nothing for other kinds.
function testEnd(controller: SessionController, router: ReturnType<typeof useRouter>) {
  if (controller.session().kind.kind !== "test") return {};
  return {
    test: {
      onStartLesson: () => {
        // The query is the route's key: the replace remounts the entry into one fresh lesson round
        // and a reload stays on the lesson, not the test.
        router.replace("/session?kind=lesson");
      },
      onTestOut: (unit: number) => {
        router.push(testIntroHref(unit, "out"));
      },
    },
  };
}

// Once a round is over: what "keep going" would start from where it ended, if anything.
const keepGoingAfter = (ended: ProgressState, nowMs: number): SessionKind | null =>
  keepGoingKind({ content: CONTENT, progress: ended, nowMs, offsetMin: deviceOffsetMin(nowMs) });

/**
 * Runs one session. The controller is a mutable object held for the whole round; `tick` (with the
 * time of the last move) re-renders after each activity change.
 */
function SessionRound({ progress, start, kind, isGuest, onKeepGoing }: RoundProps) {
  const router = useRouter();
  const { update } = useDeviceSettings();
  const [controller] = useState(() =>
    controllerFor(progress.record, start, kind, () => {
      update({ listening: false });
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
  const session = controller.session();
  const spent = Math.floor((tick.at - session.startMs) / MINUTE_MS);
  const next = activity ? null : keepGoingAfter(controller.progress(), tick.at);
  return (
    <SessionShell onGesture={kannel.unlock}>
      {activity ? (
        <SessionStep
          key={tick.n}
          activity={activity}
          item={activity.kind === "card" ? ITEMS.get(activity.id) : undefined}
          run={run}
          label={labelOf(session.kind)}
          minutes={spent}
          budRef={budRef}
          progress={sessionProgress(session, CONTENT, controller.progress(), tick.at)}
          count={testCount(session) ?? undefined}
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
          {...testEnd(controller, router)}
          {...(next
            ? {
                onKeepGoing: () => {
                  onKeepGoing(controller.progress(), next);
                },
              }
            : {})}
        />
      )}
    </SessionShell>
  );
}

/** Runs sessions back to back: "keep going" starts a fresh round from where the last one ended. */
export function SessionLoop(props: SessionLoopProps) {
  const [round, setRound] = useState({ n: 0, start: props.progress.state, kind: props.kind });
  return (
    <SessionRound
      key={round.n}
      {...props}
      start={round.start}
      kind={round.kind}
      onKeepGoing={(ended, kind) => {
        setRound((r) => ({ n: r.n + 1, start: ended, kind }));
      }}
    />
  );
}
