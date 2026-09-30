// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DRILL_FIXTURE as F } from "./__fixtures__/lesson";
import { SoundDrillCard } from "./sound-drill-card";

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

function setup(picked?: 0 | 1) {
  const onPick = vi.fn();
  const onFeedback = vi.fn();
  const onContinue = vi.fn();
  render(
    <SoundDrillCard
      pair={F.pair}
      target={F.target}
      audioSrc={F.audioSrc}
      picked={picked}
      notes={F.notes}
      onPick={onPick}
      onContinue={onContinue}
      onFeedback={onFeedback}
    />,
  );
  return { onPick, onContinue, onFeedback };
}

const option = (word: string) => screen.getByRole("button", { name: new RegExp(word) });

describe("sound drill card", () => {
  it("has a normal and a slow play button with accessible names", () => {
    setup();
    expect(screen.getByText("Which word did you hear?")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Play" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Play slowly" })).toBeTruthy();
  });

  it("shows both words with their English and no sheet before a pick", () => {
    setup();
    expect(within(option("korv")).getByText("basket")).toBeTruthy();
    expect(within(option("kõrv")).getByText("ear")).toBeTruthy();
    expect(screen.queryByRole("status", { name: "Feedback" })).toBeNull();
  });

  it("calls onPick with the index of the tapped word", () => {
    const { onPick } = setup();
    fireEvent.click(option("kõrv"));
    expect(onPick).toHaveBeenCalledWith(1);
    fireEvent.click(option("korv"));
    expect(onPick).toHaveBeenLastCalledWith(0);
  });

  it("picks with the 1 and 2 keys", () => {
    const { onPick } = setup();
    const card = option("korv");
    fireEvent.keyDown(card, { key: "2" });
    fireEvent.keyDown(card, { key: "1" });
    expect(onPick.mock.calls).toEqual([[1], [0]]);
  });

  it("fills the right pick and shows the correct sheet", () => {
    setup(1);
    expect(option("kõrv").getAttribute("data-state")).toBe("right");
    const sheet = screen.getByRole("status", { name: "Feedback" });
    expect(within(sheet).getByText("Õige! You heard kõrv.")).toBeTruthy();
    expect(within(sheet).getByText(F.notes.right)).toBeTruthy();
  });

  it("marks a wrong pick, rings the right word and shows the wrong sheet", () => {
    setup(0);
    expect(option("korv").getAttribute("data-state")).toBe("miss");
    expect(option("kõrv").getAttribute("data-state")).toBe("reveal");
    const sheet = screen.getByRole("status", { name: "Feedback" });
    expect(within(sheet).getByText("That was kõrv")).toBeTruthy();
    expect(within(sheet).getByText(`You picked korv. ${F.notes.wrong}`)).toBeTruthy();
  });

  it("reports the result to onFeedback: correct for the right word, wrong otherwise", () => {
    expect(setup(1).onFeedback).toHaveBeenCalledExactlyOnceWith("correct");
    cleanup();
    expect(setup(0).onFeedback).toHaveBeenCalledExactlyOnceWith("wrong");
  });

  it("ignores picks once answered and continues on Enter and Continue", () => {
    const { onPick, onContinue } = setup(0);
    fireEvent.click(option("kõrv"));
    fireEvent.keyDown(option("kõrv"), { key: "1" });
    expect(onPick).not.toHaveBeenCalled();
    fireEvent.keyDown(option("kõrv"), { key: "Enter" });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(onContinue).toHaveBeenCalledTimes(2);
  });
});
