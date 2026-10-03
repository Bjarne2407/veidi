import { LessonIntro } from "@/components/exercise/lesson-intro";
import { ReportButton } from "@/components/report/report-button";
import type { Lesson } from "@/contracts/content";

import { LessonBar } from "./lesson-bar";

export interface LessonPageProps {
  lesson: Lesson;
  /** The number of the lesson's unit, the bar's title. */
  unit: number;
  /** Audio paths keyed by Estonian text. */
  audio: Readonly<Record<string, string>>;
  progressHref: string;
  /** "Practice these": starts a practice of this lesson. */
  onPractise: () => void;
}

/**
 * A learned lesson read again: plan 44's cards under a back bar, all phrases on the last screen,
 * each opening to Slow and a report button as in the session.
 */
export function LessonPage({ lesson, unit, audio, progressHref, onPractise }: LessonPageProps) {
  return (
    <div className="bg-paper text-ink flex min-h-dvh flex-col">
      <LessonBar unit={unit} progressHref={progressHref} />
      <main className="mx-auto flex w-full max-w-(--w-exercise) flex-1 flex-col">
        <LessonIntro
          lesson={lesson}
          audio={audio}
          onPractise={onPractise}
          renderReport={(item) => (
            <ReportButton variant="pill" itemId={item.id} phrase={{ et: item.et, en: item.en }} />
          )}
          revise
        />
      </main>
    </div>
  );
}
