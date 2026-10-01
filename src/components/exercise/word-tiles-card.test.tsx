// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { grade } from "@/domain/grading";

import { LESSON_FIXTURE, TILES_FIXTURE } from "./__fixtures__/lesson";
import { WordTilesCard, type WordTilesResult } from "./word-tiles-card";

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

function setup(result?: WordTilesResult, initialValue?: number[]) {
  const onAnswer = vi.fn();
  const onFeedback = vi.fn();
  const onContinue = vi.fn();
  render(
    <WordTilesCard
      prompt={TILES_FIXTURE.prompt}
      words={[...TILES_FIXTURE.words]}
      result={result}
      onAnswer={onAnswer}
      onContinue={onContinue}
      onFeedback={onFeedback}
      {...(initialValue ? { initialValue } : {})}
    />,
  );
  return { onAnswer, onContinue, onFeedback };
}

const tap = (word: string) => {
  fireEvent.click(screen.getByRole("button", { name: word }));
};
const check = () => screen.getByRole<HTMLButtonElement>("button", { name: "Check" });

describe("word tiles card", () => {
  it("sets the word tiles at the 2xl size", () => {
    setup();
    expect(screen.getByRole("button", { name: TILES_FIXTURE.words[0] }).className).toContain(
      "text-2xl",
    );
  });

  it("passes the built sentence to onAnswer when checked", () => {
    const { onAnswer } = setup();
    for (const w of ["Ma", "ei", "saa", "aru"]) tap(w);
    fireEvent.click(check());
    expect(onAnswer).toHaveBeenCalledWith("Ma ei saa aru");
  });

  it("checks a build that leaves the wrong tiles in the bank, and it grades as right", () => {
    const { onAnswer } = setup();
    for (const w of ["Ma", "ei", "saa", "aru"]) tap(w);
    const bank = screen.getAllByRole("button").filter((b) => b.dataset.tile?.startsWith("bank-"));
    expect(bank.map((b) => b.textContent)).toEqual(["on", "sa"]);
    expect(check().disabled).toBe(false);
    fireEvent.click(check());
    expect(onAnswer).toHaveBeenCalledOnce();
    const built = String(onAnswer.mock.calls[0]?.[0]);
    expect(built).toBe("Ma ei saa aru");
    const answer = LESSON_FIXTURE.items.find((i) => i.et === TILES_FIXTURE.answer)!;
    expect(grade(built, answer, "tiles")).toBe("ok");
  });

  it("takes a placed tile back when it is tapped again", () => {
    const { onAnswer } = setup();
    tap("Ma");
    tap("sa");
    const placed = screen.getByRole("group", { name: "Your sentence" });
    fireEvent.click(within(placed).getByRole("button", { name: "sa" }));
    fireEvent.click(check());
    expect(onAnswer).toHaveBeenCalledWith("Ma");
  });

  it("keeps Check disabled until a tile is placed", () => {
    setup();
    expect(check().disabled).toBe(true);
    tap("Ma");
    expect(check().disabled).toBe(false);
  });

  it("keeps Enter's default on a tile, so it does not submit a half-built sentence", () => {
    const { onAnswer } = setup();
    tap("Ma");
    const bankTile = screen.getByRole("button", { name: "ei" });
    bankTile.focus();
    // fireEvent returns false when the handler called preventDefault.
    expect(fireEvent.keyDown(bankTile, { key: "Enter" })).toBe(true);
    const placed = within(screen.getByRole("group", { name: "Your sentence" })).getByRole(
      "button",
      { name: "Ma" },
    );
    expect(fireEvent.keyDown(placed, { key: "Enter" })).toBe(true);
    expect(onAnswer).not.toHaveBeenCalled();
  });

  it("checks on Enter", () => {
    const { onAnswer } = setup();
    tap("Ma");
    fireEvent.keyDown(screen.getByRole("group", { name: "Your sentence" }), { key: "Enter" });
    expect(onAnswer).toHaveBeenCalledWith("Ma");
  });

  it("shows the answer and what was built in the sheet when wrong", () => {
    const { onContinue } = setup(
      { state: "wrong", answer: TILES_FIXTURE.answer, translation: TILES_FIXTURE.translation },
      [2, 1],
    );
    expect(screen.getByText("Not quite. The answer is")).toBeTruthy();
    expect(screen.getByText("Ma ei saa aru.")).toBeTruthy();
    expect(screen.getByText("You built: Ma on")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(onContinue).toHaveBeenCalledOnce();
  });

  it("shows the correct sheet with the translation", () => {
    setup(
      { state: "correct", answer: TILES_FIXTURE.answer, translation: TILES_FIXTURE.translation },
      [2, 5, 0, 3],
    );
    expect(screen.getByText("Õige! Correct.")).toBeTruthy();
    expect(screen.getByText("Ma ei saa aru. I don't understand.")).toBeTruthy();
  });

  it("locks the tiles once a result is showing", () => {
    setup({ state: "correct", answer: "x", translation: "y" }, [2]);
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Ma" }).disabled).toBe(true);
  });

  it("reports the result to onFeedback once", () => {
    const { onFeedback } = setup({ state: "wrong", answer: "x", translation: "y" }, [2]);
    expect(onFeedback).toHaveBeenCalledExactlyOnceWith("wrong");
  });

  it("ignores a second Check or Enter before the result arrives", () => {
    const { onAnswer } = setup();
    tap("Ma");
    fireEvent.click(check());
    fireEvent.click(check());
    fireEvent.keyDown(screen.getByRole("group", { name: "Your sentence" }), { key: "Enter" });
    expect(onAnswer).toHaveBeenCalledOnce();
  });

  it("lets the body fill the column and pushes Check down with a spacer", () => {
    setup();
    const body = screen.getByTestId("tiles-body");
    const column = body.parentElement;
    expect(column?.className).toContain("flex-1");
    expect(body.className).toContain("flex-[1_0_auto]");
    expect(body.nextElementSibling?.className).toContain("grow");
    expect(check().closest("div")?.parentElement).toBe(column);
  });

  it("keeps the body from shrinking under the spacer", () => {
    setup();
    expect(screen.getByTestId("tiles-body").className).toContain("flex-[1_0_auto]");
  });

  it("sets the tray to wrong when the check comes back wrong", () => {
    setup(
      { state: "wrong", answer: TILES_FIXTURE.answer, translation: TILES_FIXTURE.translation },
      [2],
    );
    expect(screen.getByRole("group", { name: "Your sentence" }).getAttribute("data-state")).toBe(
      "wrong",
    );
  });
});
