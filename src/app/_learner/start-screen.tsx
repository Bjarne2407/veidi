"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { authClient } from "@/client/auth-client";
import { FirstVisit } from "@/components/home/first-visit";
import { PENGUIN_WORDS } from "@/components/kit/penguin-words";
import { ERROR_COPY } from "@/components/save-progress/copy";

import { testIntroHref } from "../session/test-intro";
import { playPenguinDrop, playPenguinTap } from "./penguin-talk";

/** First visit: Start makes a guest and opens lesson 1; the test-out link opens the unit 1 test intro. */
export function StartScreen() {
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const start = async (href: string) => {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const { error } = await authClient.signIn.anonymous();
      if (!error) {
        router.push(href);
        return;
      }
      if (error.code === "signup_closed") {
        router.replace("/closed");
        return;
      }
    } catch (error) {
      console.warn("Anonymous sign-in failed", error);
    }
    setBusy(false);
    setFailed(true);
  };

  return (
    <FirstVisit
      error={failed ? ERROR_COPY.unknown : undefined}
      words={PENGUIN_WORDS}
      onPenguinTap={playPenguinTap}
      onFlowerDrop={playPenguinDrop}
      onStart={() => {
        void start("/session?kind=lesson");
      }}
      onTestOut={() => {
        void start(testIntroHref(1, "out"));
      }}
      onHaveProgress={() => {
        router.push("/save?mode=login");
      }}
    />
  );
}
