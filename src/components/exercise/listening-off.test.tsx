// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { type ReactNode, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  CLOZE_FIXTURE,
  DIALOGUE_AUDIO_FIXTURE,
  DICTATION_FIXTURE,
  DRILL_FIXTURE,
  TILES_FIXTURE,
  TYPING_FIXTURE,
} from "./__fixtures__/lesson";
import { QUIZ_DIALOGUE_FIXTURE } from "./__fixtures__/quiz";
import { SHADOWING_LINE_FIXTURE } from "./__fixtures__/shadowing";
import type { AnswerResult } from "./answer-result-sheet";
import { ClozeCard } from "./cloze-card";
import { DictationCard } from "./dictation-card";
import { ListeningOffSheet } from "./listening-off-sheet";
import { ListeningQuiz } from "./listening-quiz";
import { ShadowingCard } from "./shadowing-card";
import { SoundDrillCard } from "./sound-drill-card";
import { TypingCard } from "./typing-card";
import { WordTilesCard, type WordTilesResult } from "./word-tiles-card";

const played: HTMLAudioElement[] = [];

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  played.length = 0;
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(function (
    this: HTMLMediaElement,
  ) {
    played.push(this);
    return Promise.resolve();
  });
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const dontKnow = () => screen.getByRole("button", { name: "I don't know" });
const cantListen = () => screen.getByRole("button", { name: "Can't listen now" });
const check = () => screen.getByRole("button", { name: "Check" });
const sheet = () => screen.getByRole("status", { name: "Feedback" });

/** Plays the parent: answers "I don't know" with the wrong sheet. */
function Parent({
  answer,
  children,
}: {
  answer: string;
  children: (props: { onDontKnow: () => void; result: AnswerResult | undefined }) => ReactNode;
}) {
  const [result, setResult] = useState<AnswerResult>();
  return children({
    result,
    onDontKnow: () => {
      setResult({ state: "wrong", answer });
    },
  });
}

function expectAnswerSheet(answer: string) {
  expect(sheet().textContent).toContain("Not quite. The answer is");
  expect(sheet().textContent).toContain(answer);
  expect(sheet().textContent).not.toContain("You wrote");
}

describe("I don't know", () => {
  it("sits under Check on the typing card and opens the wrong sheet with the answer", () => {
    render(
      <Parent answer={TYPING_FIXTURE.answer}>
        {(p) => (
          <TypingCard
            prompt={TYPING_FIXTURE.prompt}
            onAnswer={vi.fn()}
            onContinue={vi.fn()}
            {...p}
          />
        )}
      </Parent>,
    );
    expect(check().compareDocumentPosition(dontKnow()) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    fireEvent.click(dontKnow());
    expectAnswerSheet(TYPING_FIXTURE.answer);
    expect(screen.queryByRole("button", { name: "I don't know" })).toBeNull();
  });

  it("opens the wrong sheet with the sentence on the gap card", () => {
    render(
      <Parent answer={CLOZE_FIXTURE.answer}>
        {(p) => (
          <ClozeCard
            prompt={CLOZE_FIXTURE.prompt}
            before={CLOZE_FIXTURE.before}
            after={CLOZE_FIXTURE.after}
            onAnswer={vi.fn()}
            onContinue={vi.fn()}
            {...p}
          />
        )}
      </Parent>,
    );
    fireEvent.click(dontKnow());
    expectAnswerSheet(CLOZE_FIXTURE.answer);
  });

  it("opens the wrong sheet with the phrase on the dictation card", () => {
    render(
      <Parent answer={DICTATION_FIXTURE.answer}>
        {(p) => (
          <DictationCard
            audioSrc={DICTATION_FIXTURE.audioSrc}
            onAnswer={vi.fn()}
            onContinue={vi.fn()}
            {...p}
          />
        )}
      </Parent>,
    );
    fireEvent.click(dontKnow());
    expectAnswerSheet(DICTATION_FIXTURE.answer);
  });

  it("opens the wrong sheet with the sentence on the tiles card", () => {
    function Tiles() {
      const [result, setResult] = useState<WordTilesResult>();
      return (
        <WordTilesCard
          prompt={TILES_FIXTURE.prompt}
          words={[...TILES_FIXTURE.words]}
          result={result}
          onAnswer={vi.fn()}
          onContinue={vi.fn()}
          onDontKnow={() => {
            setResult({
              state: "wrong",
              answer: TILES_FIXTURE.answer,
              translation: TILES_FIXTURE.translation,
            });
          }}
        />
      );
    }
    render(<Tiles />);
    expect(check().compareDocumentPosition(dontKnow()) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    fireEvent.click(dontKnow());
    expect(sheet().textContent).toContain("Not quite. The answer is");
    expect(sheet().textContent).toContain(TILES_FIXTURE.answer);
    expect(sheet().textContent).not.toContain("You built");
  });

  it("calls back once even when tapped twice before the result arrives", () => {
    const onDontKnow = vi.fn();
    render(
      <TypingCard
        prompt={TYPING_FIXTURE.prompt}
        onAnswer={vi.fn()}
        onContinue={vi.fn()}
        onDontKnow={onDontKnow}
      />,
    );
    fireEvent.click(dontKnow());
    expect(screen.queryByRole("button", { name: "I don't know" })).toBeNull();
    expect(onDontKnow).toHaveBeenCalledTimes(1);
  });

  it("is absent without the callback", () => {
    render(<TypingCard prompt={TYPING_FIXTURE.prompt} onAnswer={vi.fn()} onContinue={vi.fn()} />);
    expect(screen.queryByRole("button", { name: "I don't know" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Can't listen now" })).toBeNull();
  });
});

describe("Can't listen now", () => {
  it("shows on the dictation card", () => {
    const onCantListen = vi.fn();
    render(
      <DictationCard
        audioSrc={DICTATION_FIXTURE.audioSrc}
        onAnswer={vi.fn()}
        onContinue={vi.fn()}
        onCantListen={onCantListen}
      />,
    );
    fireEvent.click(cantListen());
    expect(onCantListen).toHaveBeenCalledTimes(1);
  });

  it("shows on the sound drill until the learner picks", () => {
    const onCantListen = vi.fn();
    const props = {
      pair: DRILL_FIXTURE.pair,
      target: DRILL_FIXTURE.target,
      audioSrc: DRILL_FIXTURE.audioSrc,
      notes: DRILL_FIXTURE.notes,
      onPick: vi.fn(),
      onContinue: vi.fn(),
      onCantListen,
    };
    const { rerender } = render(<SoundDrillCard {...props} />);
    fireEvent.click(cantListen());
    expect(onCantListen).toHaveBeenCalledTimes(1);
    rerender(<SoundDrillCard {...props} picked={0} />);
    expect(screen.queryByRole("button", { name: "Can't listen now" })).toBeNull();
  });

  it("shows on the listening quiz's listen screen and its questions", () => {
    const onCantListen = vi.fn();
    render(
      <ListeningQuiz
        dialogue={QUIZ_DIALOGUE_FIXTURE}
        learner="Sina"
        audio={DIALOGUE_AUDIO_FIXTURE}
        autoplay={false}
        onCantListen={onCantListen}
        onDone={vi.fn()}
      />,
    );
    fireEvent.click(cantListen());
    expect(onCantListen).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "To the questions" }));
    fireEvent.click(cantListen());
    expect(onCantListen).toHaveBeenCalledTimes(2);
  });

  it("shows on the shadowing card", () => {
    const onCantListen = vi.fn();
    render(
      <ShadowingCard
        line={SHADOWING_LINE_FIXTURE}
        autoplay={false}
        onDone={vi.fn()}
        onCantListen={onCantListen}
      />,
    );
    fireEvent.click(cantListen());
    expect(onCantListen).toHaveBeenCalledTimes(1);
  });

  it("plays nothing by itself when autoplay is off", () => {
    render(<ShadowingCard line={SHADOWING_LINE_FIXTURE} autoplay={false} onDone={vi.fn()} />);
    render(
      <ListeningQuiz
        dialogue={QUIZ_DIALOGUE_FIXTURE}
        learner="Sina"
        audio={DIALOGUE_AUDIO_FIXTURE}
        autoplay={false}
        onDone={vi.fn()}
      />,
    );
    expect(played).toHaveLength(0);
  });
});

describe("listening off sheet", () => {
  it("shows its title, text and Continue, and Continue calls back", () => {
    const onContinue = vi.fn();
    render(<ListeningOffSheet open onContinue={onContinue} />);
    expect(screen.getByText("Listening is off")).toBeTruthy();
    expect(screen.getByText("You can turn listening exercises back on in Settings.")).toBeTruthy();
    const button = screen.getByRole("button", { name: "Continue" });
    expect(document.activeElement).toBe(button);
    fireEvent.click(button);
    expect(onContinue).toHaveBeenCalledTimes(1);
  });

  it("renders nothing while closed", () => {
    render(<ListeningOffSheet open={false} onContinue={vi.fn()} />);
    expect(screen.queryByText("Listening is off")).toBeNull();
  });
});
