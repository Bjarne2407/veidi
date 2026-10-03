// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TYPING_FIXTURE as F } from "./__fixtures__/lesson";
import { TypingCard, type TypingResult } from "./typing-card";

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

function setup(result?: TypingResult, initialValue?: string) {
  const onAnswer = vi.fn();
  const onContinue = vi.fn();
  render(
    <TypingCard
      prompt={F.prompt}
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

describe("typing card", () => {
  it("starts empty with Check disabled and no sheet", () => {
    setup();
    expect(box().value).toBe("");
    expect(check().disabled).toBe(true);
    expect(screen.queryByRole("status", { name: "Feedback" })).toBeNull();
  });

  it("sets the typed answer at the 2xl size", () => {
    setup();
    expect(box().className).toContain("text-2xl");
  });

  it("enables Check once something is typed and passes the text to onAnswer", () => {
    const { onAnswer } = setup();
    type("Kas sa");
    expect(check().disabled).toBe(false);
    fireEvent.click(check());
    expect(onAnswer).toHaveBeenCalledWith("Kas sa");
  });

  it("submits on Enter without adding a newline", () => {
    const { onAnswer } = setup();
    type("Kas sa");
    fireEvent.keyDown(box(), { key: "Enter" });
    expect(onAnswer).toHaveBeenCalledWith("Kas sa");
  });

  it("does not submit an empty answer on Enter", () => {
    const { onAnswer } = setup();
    fireEvent.keyDown(box(), { key: "Enter" });
    expect(onAnswer).not.toHaveBeenCalled();
  });

  it("shows the correct sheet with the answer", () => {
    setup({ state: "correct", answer: F.answer }, F.answer);
    const sheet = screen.getByRole("status", { name: "Feedback" });
    expect(within(sheet).getByText("Õige! Correct.")).toBeTruthy();
    expect(within(sheet).getByText(F.answer)).toBeTruthy();
  });

  it("shows the almost sheet with the wrong letters marked", () => {
    setup({ state: "almost", answer: F.answer, marked: [...F.almostMarked] }, F.almostTyped);
    expect(screen.getByText("Almost")).toBeTruthy();
    expect(screen.getByText("ää").tagName).toBe("MARK");
    expect(screen.getByText("Check the marked letters. It still counts as right.")).toBeTruthy();
  });

  it("shows the answer and what was written in the wrong sheet", () => {
    setup({ state: "wrong", answer: F.answer }, F.wrongTyped);
    const sheet = screen.getByRole("status", { name: "Feedback" });
    expect(within(sheet).getByText("Not quite. The answer is")).toBeTruthy();
    expect(within(sheet).getByText(F.answer)).toBeTruthy();
    expect(screen.getByText(`You wrote: ${F.wrongTyped}`)).toBeTruthy();
  });

  it("continues on Enter and from Continue once a result shows", () => {
    const { onContinue } = setup({ state: "wrong", answer: F.answer }, F.wrongTyped);
    fireEvent.keyDown(box(), { key: "Enter" });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(onContinue).toHaveBeenCalledTimes(2);
  });

  it("reports the result once to onFeedback and the penguin reacts", () => {
    const onFeedback = vi.fn();
    const props = { prompt: F.prompt, onAnswer: vi.fn(), onContinue: vi.fn(), onFeedback };
    const { rerender, container } = render(<TypingCard {...props} />);
    expect(container.querySelector("svg[data-pose]")?.getAttribute("data-pose")).toBe("neutral");
    rerender(<TypingCard {...props} result={{ state: "almost", answer: F.answer }} />);
    rerender(<TypingCard {...props} result={{ state: "almost", answer: F.answer }} />);
    expect(onFeedback).toHaveBeenCalledExactlyOnceWith("almost");
    expect(container.querySelector("svg[data-pose]")?.getAttribute("data-pose")).toBe("encourage");
  });

  it("ignores a second Enter or Check before the result arrives", () => {
    const { onAnswer } = setup();
    type("Kas sa");
    fireEvent.keyDown(box(), { key: "Enter" });
    fireEvent.keyDown(box(), { key: "Enter" });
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
    expect(box().parentElement?.className).not.toContain("animate-nudge");
  });

  it("nudges a wrong answer otherwise", () => {
    setup({ state: "wrong", answer: F.answer }, F.wrongTyped);
    expect(box().parentElement?.className).toContain("animate-nudge");
  });

  it("locks the text after a result", () => {
    setup({ state: "wrong", answer: F.answer }, F.wrongTyped);
    expect(box().readOnly).toBe(true);
    fireEvent.change(box(), { target: { value: "x" } });
    expect(box().value).toBe(F.wrongTyped);
  });

  it("keeps focus in the input after a letter key", () => {
    setup(undefined, "k");
    box().focus();
    box().setSelectionRange(1, 1);
    const key = screen.getByRole("button", { name: "Insert õ" });
    // The bar cancels mousedown so the field keeps focus.
    expect(fireEvent.mouseDown(key)).toBe(false);
    fireEvent.click(key);
    expect(box().value).toBe("kõ");
    expect(document.activeElement).toBe(box());
  });

  it("keeps focus in the input after submitting", () => {
    setup();
    type("Kas sa");
    box().focus();
    expect(fireEvent.mouseDown(check())).toBe(false);
    fireEvent.click(check());
    fireEvent.keyDown(box(), { key: "Enter" });
    expect(document.activeElement).toBe(box());
  });

  it("stays tall on focus on a phone, because only a caller can ask for compact", () => {
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query === "(max-width: 767px)",
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    setup();
    // In act, so a state change from the focus would be rendered before the assertions.
    act(() => {
      box().focus();
    });
    expect(document.activeElement).toBe(box());
    const label = screen.getByText("Write in Estonian");
    expect(label.className).toContain("text-sm");
    expect(label.className).not.toContain("flex-1");
    expect(label.parentElement?.className).toContain("text-center");
  });

  it("puts Check right after the field with no spacer between", () => {
    setup();
    expect(box().compareDocumentPosition(check()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(document.querySelector(".grow.md\\:hidden")).toBeNull();
  });

  it("keeps focus in the field when a disabled Check is pressed", () => {
    setup();
    box().focus();
    const notPrevented = fireEvent.mouseDown(check());
    expect(notPrevented).toBe(false);
    expect(document.activeElement).toBe(box());
  });

  it("focuses the field on mount", () => {
    setup();
    expect(document.activeElement).toBe(box());
  });

  it("sets the keyboard hints on the field", () => {
    setup();
    expect(box().getAttribute("enterkeyhint")).toBe("done");
    expect(box().getAttribute("autocorrect")).toBe("off");
    expect(box().getAttribute("autocapitalize")).toBe("off");
  });

  it("ignores Enter while composing and checks on Enter after it", () => {
    const { onAnswer } = setup();
    type("tere");
    fireEvent.keyDown(box(), { key: "Enter", isComposing: true });
    fireEvent.keyDown(box(), { key: "Enter", keyCode: 229 });
    expect(onAnswer).not.toHaveBeenCalled();
    fireEvent.keyDown(box(), { key: "Enter" });
    expect(onAnswer).toHaveBeenCalledWith("tere");
  });

  it("grows with a long answer from two lines up to four, then scrolls", () => {
    setup();
    type("see on väga pikk vastus ".repeat(12));
    const cls = box().classList;
    expect(cls).toContain("field-sizing-content");
    expect(cls).toContain("min-h-[2.5em]");
    expect(cls).toContain("max-h-[5em]");
    expect(cls).toContain("overflow-y-auto");
    expect(cls).not.toContain("overflow-hidden");
  });
});
