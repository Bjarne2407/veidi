// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AUDIO_FIXTURE, LESSON_FIXTURE } from "@/components/exercise/__fixtures__/lesson";

import { CanNowSayScreen } from "./can-now-say-screen";

const made: string[] = [];

class FakeAudio extends EventTarget {
  playbackRate = 1;
  constructor(readonly src: string) {
    super();
    made.push(src);
  }
  play = () => Promise.resolve();
  pause = vi.fn();
}

beforeEach(() => {
  made.length = 0;
  vi.stubGlobal("Audio", FakeAudio);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const ITEMS = [LESSON_FIXTURE.items[1], LESSON_FIXTURE.items[3]].flatMap((i) => (i ? [i] : []));

function setup(onContinue = vi.fn()) {
  render(
    <CanNowSayScreen
      lesson={LESSON_FIXTURE}
      items={ITEMS}
      audio={AUDIO_FIXTURE}
      onContinue={onContinue}
    />,
  );
  return onContinue;
}

describe("the You can now say screen", () => {
  it("shows the kicker, the title as the heading, and neither a count nor Back", () => {
    setup();
    const region = screen.getByRole("region", { name: "You can now say" });
    expect(within(region).getByText("You can now say")).toBeTruthy();
    expect(within(region).getByRole("heading", { level: 1 }).textContent).toBe(
      LESSON_FIXTURE.title,
    );
    expect(region.textContent).not.toMatch(/\d of \d/);
    expect(region.querySelector("i")).toBeNull();
    expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
    expect(screen.queryByText("New lesson")).toBeNull();
  });

  it("lists exactly the given phrases and plays one on a tap", () => {
    setup();
    const list = screen.getByRole("list", { name: "Phrases" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);
    fireEvent.click(
      within(list).getByRole("button", { name: "Play Palun korda. Please say that again." }),
    );
    expect(made).toEqual(["/audio/fixture-korda.m4a"]);
  });

  it("calls onContinue from the lone Continue button", () => {
    const onContinue = setup();
    expect(screen.queryByRole("button", { name: "Practice these" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(onContinue).toHaveBeenCalledTimes(1);
  });
});
