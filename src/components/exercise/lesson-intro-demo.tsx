"use client";

import { AUDIO_FIXTURE, LESSON_FIXTURE } from "@/components/exercise/__fixtures__/lesson";
import { LessonIntro } from "@/components/exercise/lesson-intro";

const noop = () => undefined;

/** Client wrapper so the server page can show the intro with a callback. */
export function LessonIntroDemo({ withSound = true }: { withSound?: boolean }) {
  const lesson = withSound ? LESSON_FIXTURE : { ...LESSON_FIXTURE, sound: undefined };
  return <LessonIntro lesson={lesson} audio={AUDIO_FIXTURE} onPractise={noop} />;
}
