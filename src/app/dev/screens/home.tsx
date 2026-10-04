"use client";

import { type ReactNode, useRef, useState } from "react";

import { FirstVisit } from "@/components/home/first-visit";
import { Home } from "@/components/home/home";
import { InstallSheet } from "@/components/home/install-sheet";
import { NotFound } from "@/components/home/not-found";
import { FlowerMeter } from "@/components/kit/flower-meter";
import {
  brokenStreak,
  dayOne,
  returningLearner,
} from "@/components/progress/__fixtures__/progress-fixtures";
import { ProgressPage } from "@/components/progress/progress-page";
import { LoadingSkeleton } from "@/components/settings/loading-skeleton";
import { SettingsPage } from "@/components/settings/settings-page";
import type { Theme } from "@/components/settings/theme-picker";
import type { FlightRect } from "@/components/summary/bud-flight";
import { SessionSummary } from "@/components/summary/session-summary";
import { Button } from "@/components/ui/button";

import { AUDIO, CONTENT } from "../../_learner/content";
import { LessonPage } from "../../lesson/lesson-page";

function Section({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section aria-label={label} className="border-rule border-b">
      <h2 className="text-ink-2 px-4 py-2 text-sm font-semibold">{label}</h2>
      {children}
    </section>
  );
}

const noop = () => undefined;

function SettingsDemo() {
  const [sounds, setSounds] = useState(true);
  const [autoPlay, setAutoPlay] = useState(true);
  const [vibration, setVibration] = useState(true);
  const [listening, setListening] = useState(true);
  const [theme, setTheme] = useState<Theme>("system");
  return (
    <SettingsPage
      sounds={sounds}
      onSoundsChange={setSounds}
      autoPlay={autoPlay}
      onAutoPlayChange={setAutoPlay}
      vibration={vibration}
      onVibrationChange={setVibration}
      listening={listening}
      onListeningChange={setListening}
      theme={theme}
      onThemeChange={setTheme}
      account={{ kind: "saved", email: "alex@example.com" }}
      onLogOut={noop}
      saveHref="#"
      onDownloadData={noop}
      onDeleteAccount={noop}
      backHref="#"
      privacyHref="#"
      impressumHref="#"
      version="0.1 (a1b2c3d)"
    />
  );
}

function FlightDemo() {
  const budRef = useRef<SVGSVGElement>(null);
  const [run, setRun] = useState(0);
  const [flightFrom, setFlightFrom] = useState<FlightRect | undefined>();
  const replay = () => {
    const bud = budRef.current;
    if (bud) {
      const { left, top, width, height } = bud.getBoundingClientRect();
      setFlightFrom({ left, top, width, height });
    }
    setRun((n) => n + 1);
  };
  return (
    <>
      <div className="flex items-center gap-3 p-4">
        <FlowerMeter progress={1} budRef={budRef} />
        <Button onClick={replay}>Replay</Button>
      </div>
      <SessionSummary
        key={run}
        streakDays={4}
        petalsThisWeek={4}
        minutes={10}
        reviews={18}
        newPhrases={4}
        onDone={noop}
        onKeepGoing={noop}
        {...(flightFrom ? { flightFrom } : {})}
      />
    </>
  );
}

function ProgressDemos() {
  return (
    <>
      <Section label="Progress">
        <ProgressPage {...returningLearner} />
      </Section>
      <Section label="Progress, streak broken">
        <ProgressPage {...brokenStreak} />
      </Section>
      <Section label="Progress, day one">
        <ProgressPage {...dayOne} />
      </Section>
    </>
  );
}

function InstallDemo() {
  const [open, setOpen] = useState(false);
  const close = () => {
    setOpen(false);
  };
  return (
    <div className="p-4">
      <Button
        onClick={() => {
          setOpen(true);
        }}
      >
        Open install sheet
      </Button>
      <InstallSheet open={open} onGotIt={close} onNotNow={close} />
    </div>
  );
}

const LESSON = "Please, thank you, sorry";

/** Plan 51's home states: due count, next lesson and leftovers. */
const HOME_STATES = {
  "home-both": { lessonTitle: LESSON, dueCount: 12, hasLeftovers: true },
  "home-review": { lessonTitle: null, dueCount: 12, hasLeftovers: true },
  "home-lesson": { lessonTitle: LESSON, dueCount: 0, hasLeftovers: true },
  "home-done": { lessonTitle: null, dueCount: 0, hasLeftovers: true },
} as const;

/** A dev state that needs a client callback, for the screens page's light and dark wrappers. */
type ScreenStateId = keyof typeof HOME_STATES | "lesson-page";

function PlanState({ state }: { state: ScreenStateId }) {
  if (state === "lesson-page") {
    const lesson = CONTENT.units[0]?.lessons[0];
    return lesson ? (
      <LessonPage lesson={lesson} unit={1} audio={AUDIO} progressHref="#" onPractise={noop} />
    ) : null;
  }
  return (
    <Home
      streakDays={4}
      streakPetals={4}
      {...HOME_STATES[state]}
      onStart={noop}
      wordOfTheDay={{ et: "pood", en: "shop", unit: 4 }}
      todayHref="#"
      progressHref="#"
      settingsHref="#"
    />
  );
}

/**
 * Home and progress screens with fixture props. With `state`, that one screen alone (the screens
 * page wraps it in light and dark).
 */
export function HomeScreens({ state }: { state?: ScreenStateId }) {
  if (state) return <PlanState state={state} />;
  return (
    <>
      <Section label="First visit">
        <FirstVisit onStart={noop} onHaveProgress={noop} />
      </Section>
      <Section label="Home">
        <Home
          streakDays={4}
          streakPetals={4}
          lessonTitle="Please, thank you, sorry"
          dueCount={12}
          hasLeftovers
          onStart={noop}
          wordOfTheDay={{ et: "pood", en: "shop", unit: 4 }}
          todayHref="#"
          progressHref="#"
          settingsHref="#"
        />
      </Section>
      <Section label="Session summary">
        <SessionSummary
          streakDays={4}
          petalsThisWeek={4}
          minutes={10}
          reviews={18}
          newPhrases={4}
          onDone={noop}
          onKeepGoing={noop}
        />
      </Section>
      <ProgressDemos />
      <Section label="Summary flight">
        <FlightDemo />
      </Section>
      <Section label="Settings">
        <SettingsDemo />
      </Section>
      <Section label="Loading">
        <LoadingSkeleton delayMs={0} />
      </Section>
      <Section label="Not found">
        <NotFound homeHref="#" />
      </Section>
      <Section label="Install sheet">
        <InstallDemo />
      </Section>
    </>
  );
}
