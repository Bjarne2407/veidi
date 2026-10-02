"use client";

import {
  AUDIO_FIXTURE,
  CARDS_LESSON_FIXTURE,
  LESSON_FIXTURE,
  WIDE_TABLE_LESSON_FIXTURE,
} from "@/components/exercise/__fixtures__/lesson";
import { LessonIntro } from "@/components/exercise/lesson-intro";

const noop = () => undefined;

const LESSONS = {
  plain: LESSON_FIXTURE,
  cards: CARDS_LESSON_FIXTURE,
  "wide-table": WIDE_TABLE_LESSON_FIXTURE,
} as const;

/** Client wrapper so the server page can show the intro with a callback. */
export function LessonIntroDemo({
  withSound = true,
  fixture = "plain",
}: {
  withSound?: boolean;
  fixture?: keyof typeof LESSONS;
}) {
  const base = LESSONS[fixture];
  const lesson = withSound ? base : { ...base, sound: undefined };
  return <LessonIntro lesson={lesson} audio={AUDIO_FIXTURE} onPractise={noop} />;
}
