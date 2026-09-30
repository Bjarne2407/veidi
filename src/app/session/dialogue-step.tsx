"use client";

import { useDeviceSettings } from "@/client/use-device-settings";
import { ListeningQuiz } from "@/components/exercise/listening-quiz";
import type { DialogueActivity } from "@/contracts/activity";

import { DIALOGUE_AUDIO } from "../_learner/content";
import type { Run } from "./run";

// The audio keyed by line text, as the quiz wants it (the build lists it by line order).
function audioByLine(activity: DialogueActivity): Record<string, string> {
  const paths = DIALOGUE_AUDIO[activity.dialogue.id] ?? [];
  const byText: Record<string, string> = {};
  for (const [i, line] of activity.dialogue.lines.entries()) {
    const path = paths[i];
    if (path) byText[line.et] = path;
  }
  return byText;
}

/** The listening quiz. Dialogues are between named characters, so no line is "You". */
export function DialogueStep({ activity, run }: { activity: DialogueActivity; run: Run }) {
  const { settings } = useDeviceSettings();
  return (
    <ListeningQuiz
      dialogue={activity.dialogue}
      learner=""
      autoplay={settings.autoPlay}
      audio={audioByLine(activity)}
      onDone={({ score, of }) => {
        // The event needs at least one question; a dialogue without any just moves on.
        if (of > 0) run.controller.completeDialogue(score);
        else run.controller.next();
        run.refresh();
      }}
    />
  );
}
