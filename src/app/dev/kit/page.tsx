import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import type { ReactNode } from "react";

import { AudioLettersDemo } from "@/components/kit/audio-letters-demo";
import { BaseDemo } from "@/components/kit/base-demo";
import { TileTrayDemo } from "@/components/kit/tile-tray-demo";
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
    </main>
  );
}
