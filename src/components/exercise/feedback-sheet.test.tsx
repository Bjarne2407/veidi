// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FeedbackSheet } from "./feedback-sheet";
import { TypingCard } from "./typing-card";
import { WordTilesCard } from "./word-tiles-card";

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

describe("feedback sheet", () => {
  it("is fixed to the bottom of the viewport, not positioned in its parent", () => {
    render(<FeedbackSheet state="correct" onContinue={vi.fn()} />);
    const sheet = screen.getByRole("status", { name: "Feedback" });
    expect(sheet.classList.contains("fixed")).toBe(true);
    expect(sheet.classList.contains("bottom-0")).toBe(true);
    expect(sheet.classList.contains("absolute")).toBe(false);
  });

  it("reserves room under the card with an in-flow, hidden spacer", () => {
    render(<FeedbackSheet state="correct" onContinue={vi.fn()} />);
    const spacer = screen.getByTestId("feedback-spacer");
    expect(spacer.getAttribute("aria-hidden")).toBe("true");
    expect(spacer.classList.contains("fixed")).toBe(false);
    expect(spacer.classList.contains("h-70")).toBe(true);
  });

  it("makes the spacer as tall as the sheet the observer reports", () => {
    let report: ResizeObserverCallback = () => undefined;
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(callback: ResizeObserverCallback) {
          report = callback;
        }
        observe = vi.fn();
        disconnect = vi.fn();
      },
    );
    render(<FeedbackSheet state="wrong" onContinue={vi.fn()} />);
    const sheet = screen.getByRole("status", { name: "Feedback" });
    act(() => {
      report(
        [{ target: sheet, borderBoxSize: [{ blockSize: 412, inlineSize: 390 }] }] as never,
        {} as ResizeObserver,
      );
    });
    expect(screen.getByTestId("feedback-spacer").style.height).toBe("412px");
  });

  it("moves focus to Continue when it appears", () => {
    render(<FeedbackSheet state="correct" onContinue={vi.fn()} />);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Continue" }));
  });

  it("puts focus on Continue when a typing card locks, where Enter clicks it natively", () => {
    const props = { prompt: "Do you speak English?", onAnswer: vi.fn(), onContinue: vi.fn() };
    const { rerender } = render(<TypingCard {...props} initialValue="Kas sa" />);
    const check = screen.getByRole("button", { name: "Check" });
    check.focus();
    fireEvent.click(check);
    rerender(
      <TypingCard
        {...props}
        initialValue="Kas sa"
        result={{ state: "wrong", answer: "Kas sa?" }}
      />,
    );
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Continue" }));
  });

  it("lets Enter continue a word tiles card after Check locks it", () => {
    const onContinue = vi.fn();
    const props = {
      prompt: "I don't understand.",
      words: ["saa", "Ma"],
      onAnswer: vi.fn(),
      onContinue,
      initialValue: [1],
    };
    const { rerender } = render(<WordTilesCard {...props} />);
    const check = screen.getByRole("button", { name: "Check" });
    check.focus();
    fireEvent.click(check);
    rerender(
      <WordTilesCard {...props} result={{ state: "wrong", answer: "Ma saa", translation: "x" }} />,
    );
    const active = document.activeElement ?? document.body;
    expect(active).toBe(screen.getByRole("button", { name: "Continue" }));
    fireEvent.keyDown(active, { key: "Enter" });
    expect(onContinue).toHaveBeenCalledOnce();
  });
});
