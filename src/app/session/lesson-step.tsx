"use client";

import { LessonIntro } from "@/components/exercise/lesson-intro";
import { ReportButton } from "@/components/report/report-button";
import type { LessonActivity } from "@/contracts/activity";

import { AUDIO } from "../_learner/content";
import { markGroupShown } from "./phrase-group-gate";
import type { Run } from "./run";

/** The new lesson: grammar note, sound, phrases that open to Slow and a report button. */
export function LessonStep({ activity, run }: { activity: LessonActivity; run: Run }) {
  return (
    <LessonIntro
      lesson={activity.lesson}
      audio={AUDIO}
      onPractise={() => {
        markGroupShown(run.controller, activity.lesson.id, 0);
        run.controller.completeLesson();
        run.refresh();
      }}
      renderReport={(item) => (
        <ReportButton variant="pill" itemId={item.id} phrase={{ et: item.et, en: item.en }} />
      )}
    />
  );
}
