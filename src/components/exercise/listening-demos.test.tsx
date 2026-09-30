// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ListenScreenDemo, QuizQuestionDemo, QuizTranscriptDemo } from "./listening-quiz-demo";
import { ShadowingCardDemo } from "./shadowing-card-demo";

let play: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const next = () => screen.getByRole<HTMLButtonElement>("button", { name: "Next" });
const option = (name: string) => screen.getByRole<HTMLButtonElement>("button", { name });

describe("listening and shadowing demos", () => {
  it("shows the listen screen without playing", () => {
    render(<ListenScreenDemo />);
    expect(screen.getByRole("button", { name: "Play conversation" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "To the questions" })).toBeTruthy();
    expect(play).not.toHaveBeenCalled();
  });

  it("shows an unanswered question with Next disabled", () => {
    render(<QuizQuestionDemo />);
    expect(screen.getByText("Question 1 of 2")).toBeTruthy();
    expect(screen.getByText("What does the customer order?")).toBeTruthy();
    expect(next().disabled).toBe(true);
    expect(option("Coffee").dataset.state).toBeUndefined();
  });

  it("shows a right answer with Next enabled", () => {
    render(<QuizQuestionDemo picked={1} />);
    expect(next().disabled).toBe(false);
    expect(option("Coffee").dataset.state).toBe("right");
    expect(option("Tea").dataset.state).toBeUndefined();
  });

  it("shows a wrong answer with Next enabled", () => {
    render(<QuizQuestionDemo picked={0} />);
    expect(next().disabled).toBe(false);
    expect(option("Tea").dataset.state).toBe("miss");
    expect(option("Coffee").dataset.state).toBe("right");
  });

  it("shows the transcript with the score", () => {
    render(<QuizTranscriptDemo />);
    expect(screen.getByText("1 of 2 right")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Continue" })).toBeTruthy();
  });

  it("shows the shadowing card without playing", () => {
    render(<ShadowingCardDemo />);
    expect(screen.getByText("Kas sa oled eestlane? Ei, ma olen hispaanlane.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Done" })).toBeTruthy();
    expect(play).not.toHaveBeenCalled();
  });
});
