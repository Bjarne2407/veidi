// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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
  it("moves focus to Continue when it appears", () => {
    render(<FeedbackSheet state="correct" onContinue={vi.fn()} />);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Continue" }));
  });

  it("becomes a bar across the screen from md up, with Continue on the right", () => {
    render(<FeedbackSheet state="wrong" answer="x" onContinue={vi.fn()} />);
    const sheet = screen.getByRole("status", { name: "Feedback" });
    for (const c of ["md:min-h-0", "md:flex-row", "md:items-center", "md:gap-5"]) {
      expect(sheet.className).toContain(c);
    }
    expect(screen.getByRole("button", { name: "Continue" }).className).toContain("md:min-w-45");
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
