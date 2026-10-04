"use client";

import { type Ref, useState } from "react";

import { ExerciseScreen } from "@/components/exercise/exercise-screen";
import { ReportSheet } from "@/components/report/report-sheet";
import type { Activity } from "@/contracts/activity";
import type { Item } from "@/contracts/content";

import { DialogueStep } from "./dialogue-step";
import { GroupStep } from "./group-step";
import { LessonStep } from "./lesson-step";
import type { Run } from "./run";
import { SoundStep } from "./sound-step";
import { useOnline } from "./use-online";

interface SessionStepProps {
  activity: Activity;
  /** The item of a card activity. */
  item: Item | undefined;
  run: Run;
  /** The session's kind for the top bar: "New lesson" or "Review". */
  label: string;
  /** Whole minutes into the session, for the leave sheet. */
  minutes: number;
  /** The flower meter's value, 0 to 1. */
  progress: number;
  onEnd: () => void;
  /** A test's answers so far and its questions: the top bar counts them in place of the bud. */
  count?: { done: number; of: number } | undefined;
  /** The flower meter's bud, for the summary flight. */
  budRef?: Ref<SVGSVGElement>;
}

function StepBody({ activity, item, run }: Pick<SessionStepProps, "activity" | "item" | "run">) {
  switch (activity.kind) {
    case "card":
      return item ? <GroupStep activity={activity} item={item} run={run} /> : null;
    case "lesson":
      return <LessonStep activity={activity} run={run} />;
    case "sound":
      return <SoundStep activity={activity} run={run} />;
    case "dialogue":
      return <DialogueStep activity={activity} run={run} />;
  }
}

/** One activity under the top bar. */
export function SessionStep({
  activity,
  item,
  run,
  label,
  minutes,
  progress,
  onEnd,
  count,
  budRef,
}: SessionStepProps) {
  const [reporting, setReporting] = useState(false);
  const online = useOnline();
  return (
    <>
      <main className="flex min-h-full flex-col">
        <ExerciseScreen
          label={label}
          progress={progress}
          minutes={minutes}
          offline={!online}
          onEnd={onEnd}
          {...(budRef ? { budRef } : {})}
          {...(count ? { count } : {})}
          onReport={() => {
            setReporting(true);
          }}
          className="flex-1"
        >
          <StepBody activity={activity} item={item} run={run} />
        </ExerciseScreen>
      </main>
      <ReportSheet
        open={reporting}
        onOpenChange={setReporting}
        itemId={item?.id}
        mode={activity.kind === "card" ? activity.mode : undefined}
        phrase={item && { et: item.et, en: item.en }}
      />
    </>
  );
}
