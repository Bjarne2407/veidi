"use client";

import { useState } from "react";

import { DialogueLine } from "@/components/exercise/dialogue-line";
import { usePlayAll } from "@/components/exercise/use-play-all";
import { Button } from "@/components/ui/button";
import type { Dialogue } from "@/contracts/content";

interface DialogueCardProps {
  dialogue: Dialogue;
  /** Which `who` is the learner ("You" in the bubbles). */
  learner: string;
  /** The finished unit's number, for the heading line. */
  unit: number;
  /** English title, shown under the Estonian one. */
  subtitle?: string;
  /** Audio paths keyed by Estonian text. */
  audio: Readonly<Record<string, string>>;
  onDone: () => void;
  /** Start with the English hidden, for showing that state. */
  initialShowEnglish?: boolean;
}

function Speaker() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4.5">
      <path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z" fill="currentColor" />
      <path
        d="M15.5 9.5a3.5 3.5 0 0 1 0 5M18 7a7 7 0 0 1 0 10"
        stroke="currentColor"
        fill="none"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function DialogueHeader({
  unit,
  title,
  subtitle,
}: {
  unit: number;
  title: string;
  subtitle: string | undefined;
}) {
  return (
    <header className="mb-2 grid gap-0.5 text-center">
      <p className="text-ink-3 text-sm">Unit {unit} is done. Here&apos;s a dialogue.</p>
      <h1 className="text-2xl leading-tight font-bold tracking-tight md:text-3xl">{title}</h1>
      {subtitle ? <p className="text-ink-2">{subtitle}</p> : null}
    </header>
  );
}

export function DialogueCard({
  dialogue,
  learner,
  unit,
  subtitle,
  audio,
  onDone,
  initialShowEnglish = true,
}: DialogueCardProps) {
  const [showEnglish, setShowEnglish] = useState(initialShowEnglish);
  const player = usePlayAll(dialogue.lines.map((line) => audio[line.et]));

  return (
    <div className="mx-auto flex w-full max-w-(--w-reading) flex-col">
      <div className="grid gap-2.5 px-4 pt-2 pb-6">
        <DialogueHeader unit={unit} title={dialogue.title} subtitle={subtitle} />
        <div className="my-2 flex justify-center gap-2">
          <Button
            variant="accent"
            disabled={player.index !== null}
            onClick={player.start}
            className="gap-1.5 px-4 py-2.5 text-sm"
          >
            <Speaker />
            Play all
          </Button>
          <Button
            variant="quiet"
            aria-pressed={!showEnglish}
            onClick={() => {
              setShowEnglish((shown) => !shown);
            }}
            className="bg-paper-2 px-4 py-2.5 text-sm"
          >
            {showEnglish ? "Hide English" : "Show English"}
          </Button>
        </div>
        <ul aria-label="Dialogue" className="grid gap-2.5">
          {dialogue.lines.map((line, i) => (
            <DialogueLine
              key={`${String(i)}-${line.et}`}
              who={line.who === learner ? "You" : line.who}
              et={line.et}
              en={line.en}
              mine={line.who === learner}
              speaking={player.index === i}
              showEnglish={showEnglish}
            />
          ))}
        </ul>
      </div>
      <div className="px-4 pt-3 pb-5">
        <Button full onClick={onDone}>
          Done
        </Button>
      </div>
    </div>
  );
}
