"use client";

import { useState } from "react";

import { ListeningOffSheet } from "@/components/exercise/listening-off-sheet";
import { SoundDrillCard } from "@/components/exercise/sound-drill-card";
import type { SoundActivity } from "@/contracts/activity";

import { AUDIO, SOUND_NOTES } from "../_learner/content";
import type { Run } from "./run";
import { soundTrials } from "./sound-trials";

const NO_NOTES = { right: "", wrong: "" };

/** The sound drill: one trial at a time, each pick recorded, done after the last. */
export function SoundStep({ activity, run }: { activity: SoundActivity; run: Run }) {
  const [trials] = useState(() => soundTrials(activity.pairs));
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<0 | 1 | undefined>(undefined);
  const [listeningOff, setListeningOff] = useState(false);
  const trial = trials[at];
  if (!trial) return null;
  const word = trial.pair.words[trial.target];
  return (
    <>
      <div inert={listeningOff} className="contents">
        <SoundDrillCard
          key={at}
          pair={trial.pair}
          target={trial.target}
          audioSrc={AUDIO[word.et] ?? ""}
          picked={picked}
          notes={SOUND_NOTES[activity.tag] ?? NO_NOTES}
          onPick={(index) => {
            setPicked(index);
            run.controller.pickSound(index === trial.target);
          }}
          onCantListen={() => {
            run.controller.cantListen();
            setListeningOff(true);
          }}
          onContinue={() => {
            if (at + 1 < trials.length) {
              setAt(at + 1);
              setPicked(undefined);
              return;
            }
            run.controller.completeSound();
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
