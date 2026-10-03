"use client";

import { useState } from "react";

import { LessonIntro } from "@/components/exercise/lesson-intro";
import { ReportButton } from "@/components/report/report-button";
import type { CardActivity } from "@/contracts/activity";
import type { Item } from "@/contracts/content";

import { AUDIO } from "../_learner/content";
import { CardStep } from "./card-step";
import { groupToShow, markGroupShown } from "./phrase-group-gate";
import type { Run } from "./run";

/** A card; first the screen of its phrase group when the learner has not met the card yet. */
export function GroupStep({
  activity,
  item,
  run,
}: {
  activity: CardActivity;
  item: Item;
  run: Run;
}) {
  // Decided once on mount: answering the card makes it a card with reps, but the screen is gone by then.
  const [group, setGroup] = useState(() => groupToShow(run.controller, item.id));
  if (!group) return <CardStep activity={activity} item={item} run={run} />;
  return (
    <LessonIntro
      lesson={group.lesson}
      group={group}
      audio={AUDIO}
      onPractise={() => {
        markGroupShown(run.controller, group.lesson.id, group.index);
        run.controller.markShown();
        setGroup(null);
      }}
      renderReport={(phrase) => (
        <ReportButton variant="pill" itemId={phrase.id} phrase={{ et: phrase.et, en: phrase.en }} />
      )}
    />
  );
}
