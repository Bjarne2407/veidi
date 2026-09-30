// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DICTATION_FIXTURE as F } from "./__fixtures__/lesson";
import type { AnswerResult } from "./answer-result-sheet";
import { DictationCard } from "./dictation-card";

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function setup(result?: AnswerResult, initialValue?: string) {
  const onAnswer = vi.fn();
  const onContinue = vi.fn();
  render(
    <DictationCard
      audioSrc={F.audioSrc}
      result={result}
      onAnswer={onAnswer}
      onContinue={onContinue}
      {...(initialValue === undefined ? {} : { initialValue })}
    />,
  );
  return { onAnswer, onContinue };
}

const box = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Your answer" });
const check = () => screen.getByRole<HTMLButtonElement>("button", { name: "Check" });
const type = (text: string) => {
  fireEvent.change(box(), { target: { value: text } });
};

describe("dictation card", () => {
  it("has a normal and a slow audio button with accessible names", () => {
    setup();
    expect(screen.getByText("Write what you hear")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Play" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Play slowly" })).toBeTruthy();
    expect(check().disabled).toBe(true);
  });

  it("passes the typed text to onAnswer on Enter", () => {
    const { onAnswer } = setup();
    type("Ma ei saa aru");
    fireEvent.keyDown(box(), { key: "Enter" });
    expect(onAnswer).toHaveBeenCalledWith("Ma ei saa aru");
  });

  it("passes the typed text to onAnswer from Check", () => {
    const { onAnswer } = setup();
    type("Ma ei saa aru");
    fireEvent.click(check());
    expect(onAnswer).toHaveBeenCalledWith("Ma ei saa aru");
  });

  it("inserts a letter into the box and keeps focus there", () => {
    setup(undefined, "k");
    box().focus();
    box().setSelectionRange(1, 1);
    fireEvent.click(screen.getByRole("button", { name: "Insert õ" }));
    expect(box().value).toBe("kõ");
    expect(document.activeElement).toBe(box());
  });

  it("shows the correct sheet", () => {
    setup({ state: "correct", answer: F.answer }, F.answer);
    expect(
      within(screen.getByRole("status", { name: "Feedback" })).getByText("Õige! Correct."),
    ).toBeTruthy();
  });

  it("shows the almost sheet with the wrong letters marked", () => {
    setup({ state: "almost", answer: F.answer, marked: [...F.almostMarked] }, F.almostTyped);
    const sheet = screen.getByRole("status", { name: "Feedback" });
    expect(within(sheet).getByText("Almost")).toBeTruthy();
    expect(within(sheet).getByText("aa").tagName).toBe("MARK");
  });

  it("shows the answer and what was written in the wrong sheet", () => {
    setup({ state: "wrong", answer: F.answer }, F.wrongTyped);
    const sheet = screen.getByRole("status", { name: "Feedback" });
    expect(within(sheet).getByText(F.answer)).toBeTruthy();
    expect(within(sheet).getByText(`You wrote: ${F.wrongTyped}`)).toBeTruthy();
  });
});
