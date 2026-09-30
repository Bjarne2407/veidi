"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import type { UseProgress } from "@/client/use-progress";
import { Home } from "@/components/home/home";
import { lessonStatus, streak } from "@/domain/stats";

import { CONTENT } from "./content";
import { dueCount, petalsThisWeek } from "./home-stats";
import { deviceOffsetMin } from "./save-gate";
import { useMinutes } from "./use-minutes";

/** Home for a signed-in learner, wired to progress and the saved session length. */
export function HomeScreen({ progress }: { progress: UseProgress }) {
  const router = useRouter();
  const { minutes, setMinutes } = useMinutes();
  // Read once per mount, like the gate: home is judged on arrival.
  const [now] = useState(() => Date.now());
  const offset = deviceOffsetMin(now);
  const { state } = progress;
  return (
    <Home
      streakDays={streak(state, now, offset)}
      streakPetals={petalsThisWeek(state, now, offset)}
      dueCount={dueCount(CONTENT, state, now, offset)}
      hasNewLesson={lessonStatus(CONTENT, state, now, offset).ok}
      minutes={minutes}
      onMinutesChange={setMinutes}
      onStart={() => {
        router.push("/session");
      }}
      todayHref="/"
      progressHref="/progress"
      settingsHref="/settings"
      privacyHref="/privacy"
      impressumHref="/impressum"
    />
  );
}
