"use client";

import {
  AUDIO_FIXTURE,
  CARDS_LESSON_FIXTURE,
  LESSON_FIXTURE,
  lessonWithItems,
  WIDE_TABLE_LESSON_FIXTURE,
} from "@/components/exercise/__fixtures__/lesson";
import { LessonIntro } from "@/components/exercise/lesson-intro";
import { phraseGroups } from "@/components/exercise/phrase-groups";

const noop = () => undefined;

const LESSONS = {
  plain: LESSON_FIXTURE,
  cards: CARDS_LESSON_FIXTURE,
  "wide-table": WIDE_TABLE_LESSON_FIXTURE,
  eleven: lessonWithItems(11),
} as const;

/** Client wrapper so the server page can show the intro with a callback. */
export function LessonIntroDemo({
  withSound = true,
  fixture = "plain",
  group,
}: {
  withSound?: boolean;
  fixture?: keyof typeof LESSONS;
  /** Zero-based group to show alone, as in a later session; of the fixture's phrase groups. */
  group?: number;
}) {
  const base = LESSONS[fixture];
  const lesson = withSound ? base : { ...base, sound: undefined };
  const groups = phraseGroups(lesson);
  const items = group === undefined ? undefined : groups[group];
  return (
    <LessonIntro
      lesson={lesson}
      audio={AUDIO_FIXTURE}
      onPractise={noop}
      {...(items && group !== undefined
        ? { group: { items, index: group, count: groups.length } }
        : {})}
    />
  );
}
