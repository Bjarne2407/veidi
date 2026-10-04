"use client";

import { CardLinks } from "@/components/exercise/card-links";
import { FeedbackSheet } from "@/components/exercise/feedback-sheet";
import { PromptPanel } from "@/components/exercise/prompt-panel";
import { SoundOption } from "@/components/exercise/sound-option";
import { useResultFeedback } from "@/components/exercise/use-result-feedback";
import { AudioButton } from "@/components/kit/audio-button";
import type { FeedbackState } from "@/components/kit/feedback-badge";
import { KeyBadge } from "@/components/kit/key-badge";
import type { SoundPair } from "@/contracts/content";

type Index = 0 | 1;

interface SoundDrillCardProps {
  /** The two words to choose between. */
  pair: SoundPair;
  /** Which of the two is the word that plays. */
  target: Index;
  /** Audio path for the target word. */
  audioSrc: string;
  /** The learner's pick. Unset until they choose; then the sheet shows. */
  picked?: Index | undefined;
  /** What to tell the learner about the sound, for the sheet's small line. */
  notes: { right: string; wrong: string };
  onPick: (index: Index) => void;
  onContinue: () => void;
  /** Called once when a result arrives, so the app can play the kannel note. */
  onFeedback?: (state: FeedbackState) => void;
  /** Shows "Can't listen now" until the learner picks. */
  onCantListen?: () => void;
}

const INDEXES: Index[] = [0, 1];

function DrillOptions({
  pair,
  target,
  picked,
  onPick,
}: Pick<SoundDrillCardProps, "pair" | "target" | "picked" | "onPick">) {
  const answered = picked !== undefined;
  const right = picked === target;
  const stateOf = (index: Index) => {
    if (picked === index) return right ? "right" : "miss";
    return answered && !right && index === target ? "reveal" : undefined;
  };
  return (
    <div className="grid grid-cols-2 gap-3">
      {INDEXES.map((index) => {
        const word = pair.words[index];
        return (
          <SoundOption
            key={word.et}
            et={word.et}
            en={word.en}
            keyLabel={String(index + 1)}
            state={stateOf(index)}
            answered={answered}
            onPick={() => {
              onPick(index);
            }}
          />
        );
      })}
    </div>
  );
}

function DrillSheet({
  right,
  target,
  picked,
  notes,
  onContinue,
}: {
  right: boolean;
  target: string;
  picked: string;
  notes: SoundDrillCardProps["notes"];
  onContinue: () => void;
}) {
  return (
    <FeedbackSheet
      state={right ? "correct" : "wrong"}
      title={right ? `Õige! You heard ${target}.` : `That was ${target}`}
      sub={right ? notes.right : `You picked ${picked}. ${notes.wrong}`}
      onContinue={onContinue}
    />
  );
}

/** Keyed by the caller with the item id, so state starts fresh for each item. */
export function SoundDrillCard({
  pair,
  target,
  audioSrc,
  picked,
  notes,
  onPick,
  onContinue,
  onFeedback,
  onCantListen,
}: SoundDrillCardProps) {
  const answered = picked !== undefined;
  const right = picked === target;
  useResultFeedback(answered ? (right ? "correct" : "wrong") : undefined, onFeedback);

  const pick = (index: Index) => {
    if (!answered) onPick(index);
  };

  return (
    // 1 and 2 pick, Enter continues, as in the mockup. Keys bubble up from the focused button.
    // eslint-disable-next-line jsx-a11y-x/no-static-element-interactions
    <div
      tabIndex={-1}
      className="flex w-full flex-1 flex-col"
      onKeyDown={(e) => {
        if (e.key === "1" || e.key === "2") pick(e.key === "1" ? 0 : 1);
        else if (e.key === "Enter" && answered) {
          e.preventDefault();
          onContinue();
        }
      }}
    >
      <div className="flex flex-col gap-4 px-4 py-3 md:px-0">
        <PromptPanel
          label="Which word did you hear?"
          state={answered ? (right ? "correct" : "wrong") : undefined}
        >
          <AudioButton src={audioSrc} size="large" className="mt-3" />
        </PromptPanel>
        <DrillOptions pair={pair} target={target} picked={picked} onPick={pick} />
      </div>
      <div className="grow" />
      <CardLinks onCantListen={answered ? undefined : onCantListen} />
      <p className="text-ink-3 hidden px-4 pb-4 text-xs lg:block lg:px-0">
        <KeyBadge>1</KeyBadge> or <KeyBadge>2</KeyBadge> to answer, <KeyBadge>Enter</KeyBadge> to
        continue
      </p>
      {answered ? (
        <DrillSheet
          right={right}
          target={pair.words[target].et}
          picked={pair.words[picked].et}
          notes={notes}
          onContinue={onContinue}
        />
      ) : null}
    </div>
  );
}
