"use client";

import { useState } from "react";

import { useDeviceSettings } from "@/client/use-device-settings";
import { ListeningOffSheet } from "@/components/exercise/listening-off-sheet";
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
  const [listeningOff, setListeningOff] = useState(false);
  return (
    <>
      <div inert={listeningOff} className="contents">
        <ListeningQuiz
          dialogue={activity.dialogue}
          learner=""
          autoplay={settings.autoPlay && settings.listening}
          audio={audioByLine(activity)}
          onCantListen={() => {
            run.controller.cantListen();
            setListeningOff(true);
          }}
          onDone={({ score, of }) => {
            // The event needs at least one question; a dialogue without any just moves on.
            if (of > 0) run.controller.completeDialogue(score);
            else run.controller.next();
            run.refresh();
          }}
        />
      </div>
      <ListeningOffSheet
        open={listeningOff}
        onContinue={() => {
          run.controller.next();
          run.refresh();
        }}
      />
    </>
  );
}
