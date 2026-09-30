import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import type { ReactNode } from "react";

import { LessonIntroDemo } from "@/components/exercise/lesson-intro-demo";
import { env } from "@/server/env";

export const metadata: Metadata = {
  title: "Screens",
  robots: { index: false, follow: false },
};

const THEMES = ["light", "dark"] as const;

/** One screen state, shown in a light and a dark wrapper at phone width. */
function ScreenState({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="text-ink px-4 pt-4 text-xl font-bold">
        {title}
      </h2>
      <div className="grid gap-0 md:grid-cols-2">
        {THEMES.map((theme) => (
          <div key={theme} data-theme={theme} className="bg-paper text-ink p-4">
            <h3 className="mb-3 font-semibold capitalize">{theme}</h3>
            <div className="mx-auto max-w-93.75">{children}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

// Later steps add their screens here.
function LessonIntroStates() {
  return (
    <>
      <ScreenState id="lesson-intro" title="Lesson intro">
        <LessonIntroDemo />
      </ScreenState>
      <ScreenState id="lesson-intro-no-sound" title="Lesson intro, no sound note">
        <LessonIntroDemo withSound={false} />
      </ScreenState>
    </>
  );
}

export default async function ScreensPage() {
  await connection();
  if (env.DEPLOY_ENV === "production") notFound();

  return (
    <main>
      <h1 className="sr-only">Screens</h1>
      <LessonIntroStates />
    </main>
  );
}
