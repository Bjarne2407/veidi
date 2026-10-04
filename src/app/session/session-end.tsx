"use client";

import { useState } from "react";

import { useDeviceSettings } from "@/client/use-device-settings";
import { ListeningOffSheet } from "@/components/exercise/listening-off-sheet";
import { ShadowingCard, type ShadowingLine } from "@/components/exercise/shadowing-card";
import type { FlightRect } from "@/components/summary/bud-flight";
import { TestResult } from "@/components/test/test-result";
import type { UnitTestEvent } from "@/contracts/events";
import { UNIT_TEST_PASS } from "@/contracts/progress";
import { testStatus } from "@/domain/stats";

import { AUDIO, CONTENT } from "../_learner/content";
import { deviceOffsetMin } from "../_learner/save-gate";
import { canNowSay } from "./can-now-say";
import { CanNowSayScreen } from "./can-now-say-screen";
import type { Run } from "./run";
import { SessionSummaryScreen } from "./session-summary-screen";
import { shadowLines } from "./shadow-lines";

// Shadowing is listening: none in a round that ran without it.
const shadowingFor = (run: Run) => {
  const session = run.controller.session();
  return session.listening ? shadowLines(CONTENT, session, AUDIO) : [];
};

const lastTest = (run: Run): UnitTestEvent | undefined =>
  run.controller.events().findLast((e): e is UnitTestEvent => e.kind === "test");

interface TestEnd {
  /** Where "Start unit {n}" goes: a lesson session. */
  onStartLesson: () => void;
  /** Where "Test out of unit {n}" goes: that test-out's intro. */
  onTestOut: (unit: number) => void;
}

// The result of the test this round recorded, with the buttons it offers (plan 58).
function TestEndScreen({
  event,
  run,
  onFinish,
  onStartLesson,
  onTestOut,
}: TestEnd & { event: UnitTestEvent; run: Run; onFinish: () => void }) {
  const { unit, mode, asked, almost, missed } = event.data;
  const [view] = useState(() => {
    const live = CONTENT.units.find((u) => u.unit === unit)?.lessons.flatMap((l) => l.items);
    const byId = new Map((live ?? []).map((item) => [item.id, item]));
    const now = Date.now();
    const hasNext = CONTENT.units.some((u) => u.unit === unit + 1);
    return {
      saved: live?.filter((item) => !item.removed).length ?? 0,
      hasNext,
      outOpen:
        hasNext &&
        testStatus(CONTENT, run.controller.progress(), now, deviceOffsetMin(now)).outFor(unit + 1),
      missed: missed.flatMap((id) => byId.get(id) ?? []),
    };
  });
  const score = asked.length - missed.length - almost.length / 2;
  const passed = score >= UNIT_TEST_PASS;
  const n = unit + 1;
  const next =
    passed && mode === "gate" && view.hasNext
      ? { label: `Start unit ${String(n)}`, onClick: onStartLesson }
      : passed && mode === "out" && view.outOpen
        ? {
            label: `Test out of unit ${String(n)}`,
            onClick: () => {
              onTestOut(n);
            },
          }
        : undefined;
  return (
    <TestResult
      mode={mode}
      unit={unit}
      passed={passed}
      score={score}
      of={asked.length}
      missed={view.missed}
      saved={view.saved}
      opens={view.hasNext ? n : null}
      next={next}
      audio={AUDIO}
      onHome={onFinish}
    />
  );
}

// One shadowing line. "Can't listen now" turns listening off; Continue skips the rest.
function ShadowStep({
  line,
  run,
  onDone,
  onSkipAll,
}: {
  line: ShadowingLine;
  run: Run;
  onDone: () => void;
  onSkipAll: () => void;
}) {
  const { settings } = useDeviceSettings();
  const [listeningOff, setListeningOff] = useState(false);
  return (
    <main>
      <div inert={listeningOff} className="contents">
        <ShadowingCard
          line={line}
          autoplay={settings.autoPlay && settings.listening}
          onDone={onDone}
          onCantListen={() => {
            run.controller.cantListen();
            setListeningOff(true);
          }}
        />
      </div>
      <ListeningOffSheet open={listeningOff} onContinue={onSkipAll} />
    </main>
  );
}

/** After the last activity: shadowing one line at a time, then the summary. */
export function SessionEnd({
  run,
  flightFrom,
  onFinish,
  onKeepGoing,
  test,
}: {
  run: Run;
  /** Where the meter's bud was, read once when the summary opens. */
  flightFrom?: () => FlightRect | undefined;
  onFinish: () => void;
  /** Without it the summary has no "Keep going". */
  onKeepGoing?: () => void;
  /** A test round ends on its result, not the summary (plan 58); the buttons it needs. */
  test?: TestEnd;
}) {
  const [lines] = useState(() => shadowingFor(run));
  const [at, setAt] = useState(0);
  // Read once: the session is over, and the answers it holds do not change.
  const [lessons] = useState(() =>
    canNowSay(CONTENT, run.controller.session(), run.controller.events()),
  );
  const tested = test ? lastTest(run) : undefined;
  const line = lines[at];
  const saying = lessons[at - lines.length];
  if (test && tested)
    return <TestEndScreen event={tested} run={run} onFinish={onFinish} {...test} />;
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
    <ShadowStep
      key={line.et}
      line={line}
      onDone={() => {
        setAt(at + 1);
      }}
      onSkipAll={() => {
        setAt(lines.length);
      }}
      run={run}
    />
  );
}
