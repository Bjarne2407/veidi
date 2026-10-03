"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import type { UseProgress } from "@/client/use-progress";
import { Home } from "@/components/home/home";
import { streak } from "@/domain/stats";

import { AUDIO, CONTENT } from "./content";
import { homeStarts, petalsThisWeek } from "./home-stats";
import { homePenguinWords, playPenguinDrop, playPenguinTap } from "./penguin-talk";
import { deviceOffsetMin } from "./save-gate";
import { wordOfTheDay } from "./word-of-the-day";

/** Home for a signed-in learner, wired to progress: the new lesson and the review as two starts. */
export function HomeScreen({ progress }: { progress: UseProgress }) {
  const router = useRouter();
  // Read once per mount, like the gate: home is judged on arrival.
  const [now] = useState(() => Date.now());
  const offset = deviceOffsetMin(now);
  const { state } = progress;
  const word = wordOfTheDay(CONTENT, state, AUDIO, now, offset);
  return (
    <Home
      streakDays={streak(state, now, offset)}
      streakPetals={petalsThisWeek(state, now, offset)}
      {...homeStarts(CONTENT, state, now, offset)}
      {...(word ? { wordOfTheDay: word } : {})}
      penguinWords={homePenguinWords(CONTENT, state)}
      onPenguinTap={playPenguinTap}
      onFlowerDrop={playPenguinDrop}
      onStart={(href) => {
        router.push(href);
      }}
      todayHref="/"
      progressHref="/progress"
      settingsHref="/settings"
    />
  );
}
