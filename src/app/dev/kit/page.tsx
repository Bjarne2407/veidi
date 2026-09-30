import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import type { ReactNode } from "react";

import { AudioLettersDemo } from "@/components/kit/audio-letters-demo";
import { BaseDemo } from "@/components/kit/base-demo";
import { FlowerMeterDemo } from "@/components/kit/flower-meter-demo";
import { KeyBadge } from "@/components/kit/key-badge";
import { LivePenguinDemo } from "@/components/kit/live-penguin-demo";
import { MotionDemo } from "@/components/kit/motion-demo";
import { Panel } from "@/components/kit/panel";
import { Penguin, type PenguinPose } from "@/components/kit/penguin";
import { SoundDemo } from "@/components/kit/sound-demo";
import { StreakBadge } from "@/components/kit/streak-badge";
import { StreakFlower } from "@/components/kit/streak-flower";
import { Switch } from "@/components/kit/switch";
import { TileTrayDemo } from "@/components/kit/tile-tray-demo";
import { Wordmark } from "@/components/kit/wordmark";
import { env } from "@/server/env";

export const metadata: Metadata = {
  title: "Kit",
  robots: { index: false, follow: false },
};

// Full class names so Tailwind can see them.
const COLOURS = [
  { name: "paper", swatch: "bg-paper" },
  { name: "paper-2", swatch: "bg-paper-2" },
  { name: "paper-3", swatch: "bg-paper-3" },
  { name: "ink", swatch: "bg-ink" },
  { name: "ink-2", swatch: "bg-ink-2" },
  { name: "ink-3", swatch: "bg-ink-3" },
  { name: "rule", swatch: "bg-rule" },
  { name: "brand", swatch: "bg-brand" },
  { name: "brand-ink", swatch: "bg-brand-ink" },
  { name: "brand-soft", swatch: "bg-brand-soft" },
  { name: "almost", swatch: "bg-almost" },
  { name: "almost-soft", swatch: "bg-almost-soft" },
  { name: "wrong", swatch: "bg-wrong" },
  { name: "wrong-soft", swatch: "bg-wrong-soft" },
  { name: "scrim", swatch: "bg-scrim" },
  { name: "pg-body", swatch: "bg-pg-body" },
  { name: "pg-belly", swatch: "bg-pg-belly" },
  { name: "pg-beak", swatch: "bg-pg-beak" },
  { name: "pg-eye", swatch: "bg-pg-eye" },
];

const THEMES = ["light", "dark"] as const;

function ColourSwatches() {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {COLOURS.map(({ name, swatch }) => (
        <li key={name} className="flex items-center gap-3">
          <span className={`${swatch} border-rule size-11 shrink-0 rounded-sm border-2`} />
          <code className="text-ink-2 text-sm">--{name}</code>
        </li>
      ))}
    </ul>
  );
}

function ThemedSection({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="text-ink px-4 pt-4 text-xl font-bold">
        {title}
      </h2>
      <div className="grid gap-0 md:grid-cols-2">
        {THEMES.map((theme) => (
          <div key={theme} data-theme={theme} className="bg-paper text-ink p-4">
            <h3 className="mb-3 font-semibold">{theme}</h3>
            {children}
          </div>
        ))}
      </div>
    </section>
  );
}

const POSES: PenguinPose[] = ["neutral", "happy", "encourage", "asleep", "cover"];
const PENGUIN_SIZES = [52, 96, 168];

function PenguinSet() {
  return (
    <div className="flex flex-col gap-4">
      {PENGUIN_SIZES.map((size) => (
        <div key={size} className="flex flex-wrap items-end gap-4">
          {POSES.map((pose) => (
            <figure key={pose} className="grid justify-items-center gap-1">
              <Penguin pose={pose} size={size} />
              <figcaption className="text-ink-3 text-xs">
                {pose} {size}
              </figcaption>
            </figure>
          ))}
        </div>
      ))}
    </div>
  );
}

function SettingsRow({ children, small }: { children: ReactNode; small: string }) {
  return (
    <span className="font-semibold">
      {children}
      <small className="text-ink-2 block text-xs font-normal">{small}</small>
    </span>
  );
}

function SwitchSet() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <SettingsRow small="A soft chime for right answers">Sounds</SettingsRow>
        <Switch label="Sounds" defaultChecked />
      </div>
      <div className="flex items-center justify-between gap-3">
        <SettingsRow small="On Android phones">Vibration</SettingsRow>
        <Switch label="Vibration" />
      </div>
      <div className="flex items-center justify-between gap-3">
        <SettingsRow small="Disabled, on">Sounds</SettingsRow>
        <Switch label="Sounds, disabled" defaultChecked disabled />
      </div>
      <div className="flex items-center justify-between gap-3">
        <SettingsRow small="Disabled, off">Vibration</SettingsRow>
        <Switch label="Vibration, disabled" disabled />
      </div>
    </div>
  );
}

export default async function KitPage() {
  await connection();
  if (env.DEPLOY_ENV === "production") notFound();

  return (
    <main>
      <section aria-labelledby="colour">
        <h1 className="sr-only">Kit</h1>
        <h2 id="colour" className="text-ink px-4 pt-4 text-xl font-bold">
          Colour
        </h2>
        <div className="grid gap-0 md:grid-cols-2">
          {THEMES.map((theme) => (
            <div key={theme} data-theme={theme} className="bg-paper text-ink p-4">
              <h3 className="mb-3 font-semibold">{theme}</h3>
              <ColourSwatches />
            </div>
          ))}
        </div>
      </section>
      <section aria-labelledby="base">
        <h2 id="base" className="text-ink px-4 pt-4 text-xl font-bold">
          Base components
        </h2>
        <div className="grid gap-0 md:grid-cols-2">
          {THEMES.map((theme) => (
            <div key={theme} data-theme={theme} className="bg-paper text-ink p-4">
              <h3 className="mb-3 font-semibold">{theme}</h3>
              <BaseDemo theme={theme} />
            </div>
          ))}
        </div>
      </section>
      <section aria-labelledby="audio-letters">
        <h2 id="audio-letters" className="text-ink px-4 pt-4 text-xl font-bold">
          Audio and letters
        </h2>
        <div className="grid gap-0 md:grid-cols-2">
          {THEMES.map((theme) => (
            <div key={theme} data-theme={theme} className="bg-paper text-ink p-4">
              <h3 className="mb-3 font-semibold">{theme}</h3>
              <AudioLettersDemo />
            </div>
          ))}
        </div>
      </section>
      <ThemedSection id="tiles" title="Word tiles">
        <TileTrayDemo />
      </ThemedSection>
      <ComponentSections />
    </main>
  );
}

function ComponentSections() {
  return (
    <>
      <ThemedSection id="penguin" title="Penguin">
        <PenguinSet />
      </ThemedSection>
      <ThemedSection id="live-penguin" title="Living penguin">
        <LivePenguinDemo />
      </ThemedSection>
      <ThemedSection id="streak-flower" title="Streak flower">
        <div className="flex items-end gap-6">
          {[0, 3, 7].map((n) => (
            <StreakFlower key={n} filled={n} size={64} />
          ))}
        </div>
      </ThemedSection>
      <ThemedSection id="flower-meter" title="Flower meter">
        <FlowerMeterDemo />
      </ThemedSection>
      <ThemedSection id="switch" title="Switch">
        <SwitchSet />
      </ThemedSection>
      <section aria-labelledby="sounds">
        <h2 id="sounds" className="text-ink px-4 pt-4 text-xl font-bold">
          Sounds
        </h2>
        <div data-theme="light" className="bg-paper text-ink p-4">
          <SoundDemo />
        </div>
      </section>
      <ThemedSection id="motion" title="Motion">
        <MotionDemo />
      </ThemedSection>
      <ThemedSection id="panel" title="Panel">
        <Panel>
          <p className="text-ink-3 text-sm">Build it in Estonian</p>
          <p className="text-xl font-semibold">I don&apos;t understand.</p>
        </Panel>
      </ThemedSection>
      <BadgeSections />
      <OtherPlans />
    </>
  );
}

const STREAKS = [
  { days: 1, petals: 1 },
  { days: 4, petals: 4 },
  { days: 9, petals: 2 },
  { days: 30, petals: 7 },
];

function BadgeSections() {
  return (
    <>
      <ThemedSection id="wordmark" title="Wordmark">
        <Wordmark />
      </ThemedSection>
      <ThemedSection id="streak-badge" title="Streak badge">
        <div className="flex flex-wrap items-center gap-3">
          {STREAKS.map(({ days, petals }) => (
            <StreakBadge key={days} days={days} petals={petals} />
          ))}
        </div>
      </ThemedSection>
      <ThemedSection id="key-badge" title="Key badge">
        <div className="flex flex-wrap items-center gap-2">
          {["1", "2", "Enter"].map((key) => (
            <KeyBadge key={key}>{key}</KeyBadge>
          ))}
        </div>
      </ThemedSection>
    </>
  );
}

const OTHER_PLANS: [string, string[]][] = [
  [
    "Plan 11, exercise screens",
    [
      "Top bar",
      "Prompt panel",
      "Answer box",
      "Gap input",
      "Feedback sheet",
      "Sound-drill option",
      "Phrase row",
      "Grammar note",
      "Dialogue line",
    ],
  ],
  [
    "Plan 13, home, progress, summary, settings",
    ["App bar", "Segmented control", "Stats row", "Unit row", "Skill meter"],
  ],
  ["Plan 08, save progress", ["Code input"]],
  ["Plan 12, report a mistake", ["Chips"]],
  ["Plan 15, footer", ["Footer links"]],
];

function OtherPlans() {
  return (
    <section aria-labelledby="other-plans" className="bg-paper text-ink p-4">
      <h2 id="other-plans" className="text-xl font-bold">
        Built by other plans
      </h2>
      <ul className="text-ink-2 mt-3 grid gap-1 text-sm">
        {OTHER_PLANS.map(([plan, names]) => (
          <li key={plan}>
            {names.join(", ")}: {plan}
          </li>
        ))}
      </ul>
    </section>
  );
}
