"use client";

import { SHADOWING_LINE_FIXTURE } from "@/components/exercise/__fixtures__/shadowing";
import { ShadowingCard } from "@/components/exercise/shadowing-card";

const noop = () => undefined;

/** Client wrapper so a server page can show the card with a callback. Never plays. */
export function ShadowingCardDemo() {
  return <ShadowingCard line={SHADOWING_LINE_FIXTURE} autoplay={false} onDone={noop} />;
}
