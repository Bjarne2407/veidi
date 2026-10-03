"use client";

import { AUDIO_FIXTURE, lessonWithItems } from "@/components/exercise/__fixtures__/lesson";

import { CanNowSayScreen } from "./can-now-say-screen";

const noop = () => undefined;
const LESSON = lessonWithItems(11);

/** Client wrapper so the server page can show "You can now say" with a callback. */
export function CanNowSayDemo() {
  return (
    <CanNowSayScreen
      lesson={LESSON}
      items={LESSON.items.slice(0, 6)}
      audio={AUDIO_FIXTURE}
      onContinue={noop}
    />
  );
}
