"use client";

import { LessonFooter } from "@/components/exercise/lesson-footer";
import { LessonProgress } from "@/components/exercise/lesson-progress";
import { PhraseList } from "@/components/exercise/phrase-list";

import { AUDIO } from "../_learner/content";
import type { CanNowSay } from "./can-now-say";

const noop = () => undefined;

/** The phrases of a new lesson that were answered right: plan 44's phrases screen with other words. */
export function CanNowSayScreen({
  lesson,
  items,
  audio = AUDIO,
  onContinue,
}: CanNowSay & {
  /** Audio paths keyed by Estonian text. */
  audio?: Readonly<Record<string, string>>;
  onContinue: () => void;
}) {
  return (
    <section aria-label="You can now say" className="flex flex-1 flex-col">
      <LessonProgress title={lesson.title} index={0} total={1} kicker="You can now say" />
      <div className="mb-auto grid gap-5 px-4 py-6">
        <h1 className="text-ink px-1 text-3xl leading-[1.05] font-bold tracking-tight">
          {lesson.title}
        </h1>
        <PhraseList items={items} audio={audio} />
      </div>
      <LessonFooter
        canGoBack={false}
        isLast={false}
        onBack={noop}
        onContinue={onContinue}
        onPractise={noop}
      />
    </section>
  );
}
