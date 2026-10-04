"use client";

import { useState } from "react";

import { ListenScreen } from "@/components/exercise/listen-screen";
import { QuizQuestionScreen } from "@/components/exercise/quiz-question-screen";
import { QuizTranscript } from "@/components/exercise/quiz-transcript";
import type { Dialogue } from "@/contracts/content";

interface ListeningQuizProps {
  dialogue: Dialogue;
  /** Which `who` is the learner ("You" in the transcript). */
  learner: string;
  /** Audio paths keyed by Estonian text. */
  audio: Readonly<Record<string, string>>;
  /** Play the conversation when the listen screen opens. */
  autoplay?: boolean;
  /**
   * Called on Continue after the transcript; the caller records the `dialogue` event.
   * `of` is 0 when the dialogue has no questions; then there is nothing to record
   * (the `dialogue` event needs `of >= 1`).
   */
  /** Shows "Can't listen now" on the listen and question screens. */
  onCantListen?: () => void;
  onDone: (result: { score: number; of: number }) => void;
}

/** Listen, answer one question per screen, then read the transcript with the score. */
export function ListeningQuiz({
  dialogue,
  learner,
  audio,
  autoplay = true,
  onCantListen,
  onDone,
}: ListeningQuizProps) {
  // -1 is the listen screen, questions.length is the transcript.
  const [step, setStep] = useState(-1);
  const [picks, setPicks] = useState<readonly number[]>([]);
  const total = dialogue.questions.length;
  const score = picks.filter((pick, i) => pick === dialogue.questions[i]?.answer).length;

  if (step < 0) {
    return (
      <ListenScreen
        dialogue={dialogue}
        audio={audio}
        autoplay={autoplay}
        onCantListen={onCantListen}
        onContinue={() => {
          setStep(total === 0 ? total : 0);
        }}
      />
    );
  }
  if (step < total) {
    return (
      <QuizQuestionScreen
        key={step}
        dialogue={dialogue}
        audio={audio}
        index={step}
        picked={picks[step]}
        onPick={(option) => {
          setPicks((all) => (all.length > step ? all : [...all, option]));
        }}
        onCantListen={onCantListen}
        onNext={() => {
          setStep(step + 1);
        }}
      />
    );
  }
  return (
    <QuizTranscript
      dialogue={dialogue}
      learner={learner}
      audio={audio}
      score={score}
      onContinue={() => {
        onDone({ score, of: total });
      }}
    />
  );
}
