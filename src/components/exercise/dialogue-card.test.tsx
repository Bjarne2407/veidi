// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DIALOGUE_AUDIO_FIXTURE, DIALOGUE_FIXTURE } from "./__fixtures__/lesson";
import { DialogueCard } from "./dialogue-card";

const played: HTMLAudioElement[] = [];

beforeEach(() => {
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
});

function setup() {
  const onDone = vi.fn();
  render(
    <DialogueCard
      dialogue={DIALOGUE_FIXTURE}
      learner="Sina"
      unit={3}
      subtitle="At the café"
      audio={DIALOGUE_AUDIO_FIXTURE}
      onDone={onDone}
    />,
  );
  return { onDone };
}

const lines = () => within(screen.getByRole("list", { name: "Dialogue" })).getAllByRole("listitem");

describe("dialogue card", () => {
  it("shows the heading, every line and the learner as You", () => {
    setup();
    expect(screen.getByText("Unit 3 is done. Here's a dialogue.")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Kohvikus");
    expect(lines()).toHaveLength(DIALOGUE_FIXTURE.lines.length);
    expect(within(lines()[1]!).getByText("You")).toBeTruthy();
    expect(within(lines()[0]!).getByText("Mari")).toBeTruthy();
  });

  it("hides and shows the English, the label saying what a press does", () => {
    setup();
    expect(screen.getByText("Two euros.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Hide English" }));
    expect(screen.queryByText("Two euros.")).toBeNull();
    expect(screen.getByText("Kaks eurot.")).toBeTruthy();
    const toggle = screen.getByRole("button", { name: "Show English" });
    expect(toggle.hasAttribute("aria-pressed")).toBe(false);
    fireEvent.click(toggle);
    expect(screen.getByText("Two euros.")).toBeTruthy();
  });

  it("plays every line in order and rings the one being played", () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Play all" }));
    expect(played).toHaveLength(1);
    expect(lines()[0]?.getAttribute("data-speaking")).toBe("true");
    for (let i = 1; i < DIALOGUE_FIXTURE.lines.length; i++) {
      act(() => {
        played.at(-1)?.dispatchEvent(new Event("ended"));
      });
      expect(played).toHaveLength(i + 1);
      expect(lines()[i]?.getAttribute("data-speaking")).toBe("true");
      expect(lines()[i - 1]?.getAttribute("data-speaking")).toBe("false");
    }
    act(() => {
      played.at(-1)?.dispatchEvent(new Event("ended"));
    });
    expect(lines().every((l) => l.getAttribute("data-speaking") === "false")).toBe(true);
    expect(played.map((a) => a.getAttribute("src"))).toEqual(
      DIALOGUE_FIXTURE.lines.map((l) => DIALOGUE_AUDIO_FIXTURE[l.et]),
    );
  });

  it("disables Play all while it is playing", () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Play all" }));
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Play all" }).disabled).toBe(true);
  });

  it("calls onDone from Done", () => {
    const { onDone } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(onDone).toHaveBeenCalledOnce();
  });
});
