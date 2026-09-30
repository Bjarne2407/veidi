"use client";

import { type ReactNode, useState } from "react";

import { FirstVisit } from "@/components/home/first-visit";
import { Home } from "@/components/home/home";
import { DEFAULT_MINUTES, type Minutes } from "@/components/home/minutes-picker";
import { dayOne, returningLearner } from "@/components/progress/__fixtures__/progress-fixtures";
import { ProgressPage } from "@/components/progress/progress-page";
import { SessionSummary } from "@/components/summary/session-summary";

function Section({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section aria-label={label} className="border-line border-b">
      <h2 className="text-ink-2 px-4 py-2 text-sm font-semibold">{label}</h2>
      {children}
    </section>
  );
}

const noop = () => undefined;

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
      <Section label="Progress">
        <ProgressPage {...returningLearner} />
      </Section>
      <Section label="Progress, day one">
        <ProgressPage {...dayOne} />
      </Section>
    </>
  );
}
