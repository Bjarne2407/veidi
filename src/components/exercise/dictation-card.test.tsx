// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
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

  describe("on focus", () => {
    const stubWidth = (phone: boolean) => {
      vi.stubGlobal("matchMedia", (query: string) => ({
        matches: phone && query === "(max-width: 767px)",
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }));
    };
    const label = () => screen.getByText("Write what you hear");
    const play = () => screen.getByRole("button", { name: "Play" });
    const slow = () => screen.getByRole("button", { name: "Play slowly" });
    const isCompact = () => label().parentElement?.className.includes("text-left") ?? false;
    const expectCompact = () => {
      expect(isCompact()).toBe(true);
      expect(label().className).toContain("font-semibold");
      expect(play().className).toContain("size-14");
      expect(play().className).not.toContain("size-18");
    };
    const expectTall = () => {
      expect(isCompact()).toBe(false);
      expect(label().className).toContain("text-sm");
      expect(play().className).toContain("size-18");
      expect(play().className).not.toContain("size-14");
    };
    const played: HTMLMediaElement[] = [];
    const pause = vi.fn();
    const focusBox = () => {
      act(() => {
        box().focus();
      });
    };
    const blurBox = () => {
      act(() => {
        box().blur();
      });
    };

    beforeEach(() => {
      played.length = 0;
      vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(function (
        this: HTMLMediaElement,
      ) {
        played.push(this);
        return Promise.resolve();
      });
      pause.mockClear();
      vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(pause);
    });

    it("compacts when the box gets focus on a phone and goes tall again on blur", () => {
      stubWidth(true);
      setup();
      expectTall();
      focusBox();
      expectCompact();
      blurBox();
      expectTall();
    });

    it("stays tall on focus at desktop width", () => {
      stubWidth(false);
      setup();
      focusBox();
      expect(document.activeElement).toBe(box());
      expectTall();
    });

    it.each([
      ["Play", play, "Play"],
      ["slow", slow, "Play slowly"],
    ])("keeps the box focused and the panel compact while %s plays", (_n, button) => {
      stubWidth(true);
      setup();
      focusBox();
      expect(fireEvent.mouseDown(button())).toBe(false);
      fireEvent.click(button());
      expect(document.activeElement).toBe(box());
      expectCompact();
      expect(button().getAttribute("data-state")).toBe("playing");
      expect(played).toHaveLength(1);
    });

    it("keeps the same Play button and the clip playing across the swap", () => {
      stubWidth(true);
      setup();
      const before = play();
      fireEvent.click(before);
      expect(before.getAttribute("data-state")).toBe("playing");
      focusBox();
      expectCompact();
      expect(play()).toBe(before);
      expect(play().getAttribute("data-state")).toBe("playing");
      expect(pause).not.toHaveBeenCalled();
    });
  });
});
