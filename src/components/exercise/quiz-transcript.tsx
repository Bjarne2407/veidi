"use client";

import { useState } from "react";

import { TranscriptControls } from "@/components/exercise/transcript-controls";
import { TranscriptLine } from "@/components/exercise/transcript-line";
import { usePlayAll } from "@/components/exercise/use-play-all";
import { Button } from "@/components/ui/button";
import type { Dialogue } from "@/contracts/content";

interface QuizTranscriptProps {
  dialogue: Dialogue;
  /** Which `who` is the learner ("You" in the bubbles). */
  learner: string;
  audio: Readonly<Record<string, string>>;
  score: number;
  onContinue: () => void;
}

/** The round-5 dialogue screen after the questions: score line, per-line audio, Continue. */
export function QuizTranscript({
  dialogue,
  learner,
  audio,
  score,
  onContinue,
}: QuizTranscriptProps) {
  const [showEnglish, setShowEnglish] = useState(true);
  const player = usePlayAll(dialogue.lines.map((line) => audio[line.et]));

  return (
    <div className="mx-auto flex w-full max-w-(--w-reading) flex-col">
      <div className="grid gap-2.5 px-4 pt-2 pb-6">
        <header className="mb-2 grid gap-0.5 text-center">
          <h1 className="text-2xl leading-tight font-bold tracking-tight md:text-3xl">
            {dialogue.title}
          </h1>
          {dialogue.questions.length > 0 && (
            <p className="text-ink-2">
              {score} of {dialogue.questions.length} right
            </p>
          )}
        </header>
        <TranscriptControls
          playing={player.index !== null}
          showEnglish={showEnglish}
          onPlayAll={player.start}
          onToggleEnglish={() => {
            setShowEnglish((shown) => !shown);
          }}
        />
        <ul aria-label="Dialogue" className="grid gap-2.5">
          {dialogue.lines.map((line, i) => {
            const mine = line.who === learner;
            return (
              <TranscriptLine
                key={`${String(i)}-${line.et}`}
                number={i + 1}
                who={mine ? "You" : line.who}
                et={line.et}
                en={line.en}
                mine={mine}
                speaking={player.index === i}
                showEnglish={showEnglish}
                src={audio[line.et]}
              />
            );
          })}
        </ul>
      </div>
      <div className="px-4 pt-3 pb-5">
        <Button full onClick={onContinue}>
          Continue
        </Button>
      </div>
    </div>
  );
}
