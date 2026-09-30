"use client";

import { type ReactNode, useRef, useState } from "react";

import { FirstVisit } from "@/components/home/first-visit";
import { Home } from "@/components/home/home";
import { InstallSheet } from "@/components/home/install-sheet";
import { DEFAULT_MINUTES, type Minutes } from "@/components/home/minutes-picker";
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
  const [minutes, setMinutes] = useState<Minutes>(DEFAULT_MINUTES);
  const [sounds, setSounds] = useState(true);
  const [autoPlay, setAutoPlay] = useState(true);
  const [vibration, setVibration] = useState(true);
  const [theme, setTheme] = useState<Theme>("system");
  return (
    <SettingsPage
      minutes={minutes}
      onMinutesChange={setMinutes}
      sounds={sounds}
      onSoundsChange={setSounds}
      autoPlay={autoPlay}
      onAutoPlayChange={setAutoPlay}
      vibration={vibration}
      onVibrationChange={setVibration}
      theme={theme}
      onThemeChange={setTheme}
      account={{ kind: "saved", email: "alex@example.com" }}
      onLogOut={noop}
      saveHref="#"
      onDownloadData={noop}
      onDeleteAccount={noop}
      backHref="#"
      reportHref="#"
      privacyHref="#"
      impressumHref="#"
      version="0.1 (a1b2c3d)"
    />
  );
}

function FlightDemo() {
  const meterRef = useRef<HTMLDivElement>(null);
  const [run, setRun] = useState(0);
  const [flightFrom, setFlightFrom] = useState<FlightRect | undefined>();
  const replay = () => {
    const bud = meterRef.current?.querySelector("svg");
    if (bud) {
      const { left, top, width, height } = bud.getBoundingClientRect();
      setFlightFrom({ left, top, width, height });
    }
    setRun((n) => n + 1);
  };
  return (
    <>
      <div ref={meterRef} className="flex items-center gap-3 p-4">
        <FlowerMeter progress={1} />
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

/** Home and progress screens with fixture props. Later steps add more sections. */
export function HomeScreens() {
  const [minutes, setMinutes] = useState<Minutes>(DEFAULT_MINUTES);
  return (
    <>
      <Section label="First visit">
        <FirstVisit onStart={noop} onHaveProgress={noop} />
      </Section>
      <Section label="Home">
        <Home
          streakDays={4}
          streakPetals={4}
          dueCount={12}
          hasNewLesson
          minutes={minutes}
          onMinutesChange={setMinutes}
          onStart={noop}
          wordOfTheDay={{ et: "pood", en: "shop", unit: 4 }}
          todayHref="#"
          progressHref="#"
          settingsHref="#"
          reportHref="#"
          privacyHref="#"
          impressumHref="#"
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
