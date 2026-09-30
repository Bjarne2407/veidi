"use client";

import { DIALOGUE_AUDIO_FIXTURE } from "@/components/exercise/__fixtures__/lesson";
import { QUIZ_DIALOGUE_FIXTURE } from "@/components/exercise/__fixtures__/quiz";
import { ListenScreen } from "@/components/exercise/listen-screen";
import { QuizQuestionScreen } from "@/components/exercise/quiz-question-screen";
import { QuizTranscript } from "@/components/exercise/quiz-transcript";

const noop = () => undefined;

/** The listen screen, as it looks before the questions. Never plays in the demo. */
export function ListenScreenDemo() {
  return (
    <ListenScreen
      dialogue={QUIZ_DIALOGUE_FIXTURE}
      audio={DIALOGUE_AUDIO_FIXTURE}
      autoplay={false}
      onContinue={noop}
    />
  );
}

/** Question 1 ("Coffee" is right). `picked` unset is unanswered; 1 is right; 0 is wrong. */
export function QuizQuestionDemo({ picked }: { picked?: 0 | 1 }) {
  return (
    <QuizQuestionScreen
      dialogue={QUIZ_DIALOGUE_FIXTURE}
      audio={DIALOGUE_AUDIO_FIXTURE}
      index={0}
      picked={picked}
      onPick={noop}
      onNext={noop}
    />
  );
}

/** The transcript after the questions, with the score line. */
export function QuizTranscriptDemo({ score = 1 }: { score?: number }) {
  return (
    <QuizTranscript
      dialogue={QUIZ_DIALOGUE_FIXTURE}
      learner="Sina"
      audio={DIALOGUE_AUDIO_FIXTURE}
      score={score}
      onContinue={noop}
    />
  );
}
