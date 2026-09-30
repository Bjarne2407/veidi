"use client";

import type { ReactNode } from "react";

import { FirstVisit } from "@/components/home/first-visit";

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
  return (
    <Section label="First visit">
      <FirstVisit onStart={noop} onHaveProgress={noop} />
    </Section>
  );
}
