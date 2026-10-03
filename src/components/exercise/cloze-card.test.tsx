// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CLOZE_FIXTURE as F } from "./__fixtures__/lesson";
import type { AnswerResult } from "./answer-result-sheet";
import { ClozeCard } from "./cloze-card";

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
    <ClozeCard
      prompt={F.prompt}
      before={F.before}
      after={F.after}
      hint={F.hint}
      result={result}
      onAnswer={onAnswer}
      onContinue={onContinue}
      {...(initialValue === undefined ? {} : { initialValue })}
    />,
  );
  return { onAnswer, onContinue };
}

const gap = () => screen.getByRole<HTMLInputElement>("textbox", { name: "Missing word" });
const check = () => screen.getByRole<HTMLButtonElement>("button", { name: "Check" });
const type = (text: string) => {
  fireEvent.change(gap(), { target: { value: text } });
};

describe("cloze card", () => {
  it("renders the sentence around the gap with the hint", () => {
    setup();
    expect(screen.getByText(F.hint)).toBeTruthy();
    const sentence = gap().parentElement;
    expect(sentence?.textContent).toContain("Ma");
    expect(sentence?.textContent).toContain("eesti keelt.");
    expect(check().disabled).toBe(true);
    expect(screen.queryByRole("status", { name: "Feedback" })).toBeNull();
  });

  it("passes the typed word to onAnswer on Enter", () => {
    const { onAnswer } = setup();
    type("räägin");
    fireEvent.keyDown(gap(), { key: "Enter" });
    expect(onAnswer).toHaveBeenCalledWith("räägin");
  });

  it("passes the typed word to onAnswer from Check", () => {
    const { onAnswer } = setup();
    type("räägin");
    fireEvent.click(check());
    expect(onAnswer).toHaveBeenCalledWith("räägin");
  });

  it("inserts a letter into the gap and keeps focus there", () => {
    setup(undefined, "r");
    gap().focus();
    gap().setSelectionRange(1, 1);
    fireEvent.click(screen.getByRole("button", { name: "Insert ä" }));
    expect(gap().value).toBe("rä");
    expect(document.activeElement).toBe(gap());
  });

  it("shows the correct sheet with the sentence and its English", () => {
    setup({ state: "correct", answer: F.answer, translation: F.translation }, F.word);
    const sheet = screen.getByRole("status", { name: "Feedback" });
    expect(within(sheet).getByText("Õige! Correct.")).toBeTruthy();
    expect(within(sheet).getByText(`${F.answer} ${F.translation}`)).toBeTruthy();
  });

  it("shows the almost sheet with the wrong letters marked", () => {
    setup({ state: "almost", answer: F.answer, marked: [...F.almostMarked] }, F.almostTyped);
    const sheet = screen.getByRole("status", { name: "Feedback" });
    expect(within(sheet).getByText("Almost")).toBeTruthy();
    expect(within(sheet).getByText("ää").tagName).toBe("MARK");
  });

  it("shows the answer and what was written in the wrong sheet", () => {
    setup({ state: "wrong", answer: F.answer }, F.wrongTyped);
    const sheet = screen.getByRole("status", { name: "Feedback" });
    expect(within(sheet).getByText(F.answer)).toBeTruthy();
    expect(within(sheet).getByText(`You wrote: ${F.wrongTyped}`)).toBeTruthy();
  });

  it("ignores a second Enter or Check before the result arrives", () => {
    const { onAnswer } = setup();
    type("räägin");
    fireEvent.keyDown(gap(), { key: "Enter" });
    fireEvent.keyDown(gap(), { key: "Enter" });
    fireEvent.click(check());
    expect(onAnswer).toHaveBeenCalledOnce();
  });

  it("does not nudge a wrong answer under reduced motion", () => {
    vi.stubGlobal("matchMedia", () => ({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    setup({ state: "wrong", answer: F.answer }, F.wrongTyped);
    expect(gap().className).not.toContain("animate-nudge");
  });

  it("nudges a wrong answer otherwise", () => {
    setup({ state: "wrong", answer: F.answer }, F.wrongTyped);
    expect(gap().className).toContain("animate-nudge");
  });

  it("locks the gap and continues on Enter after a result", () => {
    const { onContinue } = setup({ state: "wrong", answer: F.answer }, F.wrongTyped);
    expect(gap().readOnly).toBe(true);
    fireEvent.keyDown(gap(), { key: "Enter" });
    expect(onContinue).toHaveBeenCalledOnce();
  });

  it("puts Check right after the field with no spacer between", () => {
    setup();
    expect(gap().compareDocumentPosition(check()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(document.querySelector(".grow.md\\:hidden")).toBeNull();
  });

  it("keeps focus in the field when a disabled Check is pressed", () => {
    setup();
    gap().focus();
    const notPrevented = fireEvent.mouseDown(check());
    expect(notPrevented).toBe(false);
    expect(document.activeElement).toBe(gap());
  });

  it("focuses the gap on mount", () => {
    setup();
    expect(document.activeElement).toBe(gap());
  });

  it("sets the keyboard hints on the gap", () => {
    setup();
    expect(gap().getAttribute("enterkeyhint")).toBe("done");
    expect(gap().getAttribute("autocorrect")).toBe("off");
    expect(gap().getAttribute("autocapitalize")).toBe("off");
  });

  it("ignores Enter while composing and checks on Enter after it", () => {
    const { onAnswer } = setup();
    type("räägin");
    fireEvent.keyDown(gap(), { key: "Enter", isComposing: true });
    fireEvent.keyDown(gap(), { key: "Enter", keyCode: 229 });
    expect(onAnswer).not.toHaveBeenCalled();
    fireEvent.keyDown(gap(), { key: "Enter" });
    expect(onAnswer).toHaveBeenCalledWith("räägin");
  });
});
