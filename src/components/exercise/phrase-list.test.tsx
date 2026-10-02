// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AUDIO_FIXTURE, LESSON_FIXTURE } from "./__fixtures__/lesson";
import { PhraseList } from "./phrase-list";

const pause = vi.fn();
const made: FakeAudio[] = [];

class FakeAudio extends EventTarget {
  playbackRate = 1;
  constructor(readonly src: string) {
    super();
    made.push(this);
  }
  play = () => Promise.resolve();
  pause = pause;
}

beforeEach(() => {
  made.length = 0;
  pause.mockClear();
  vi.stubGlobal("Audio", FakeAudio);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function setup(audio: Readonly<Record<string, string>> = AUDIO_FIXTURE) {
  render(
    <PhraseList
      items={LESSON_FIXTURE.items}
      audio={audio}
      renderReport={(item) => <button type="button">{`Report ${item.id}`}</button>}
    />,
  );
}

const list = () => screen.getByRole("list", { name: "Phrases" });
const row = (name: string) => within(list()).getByRole("button", { name });
const FIRST = "Play Kas sa räägid inglise keelt? Do you speak English?";
const SECOND = "Play Jah, natuke. Yes, a little.";
const slow = () => within(list()).getByRole("button", { name: "Play slowly" });

describe("phrase list", () => {
  it("opens no row at first and shows no Slow or report control", () => {
    setup();
    expect(within(list()).getAllByRole("listitem")).toHaveLength(LESSON_FIXTURE.items.length);
    for (const button of within(list()).getAllByRole("button")) {
      expect(button.getAttribute("aria-expanded")).toBe("false");
    }
    expect(within(list()).queryByRole("button", { name: "Play slowly" })).toBeNull();
    expect(within(list()).queryByRole("button", { name: /^Report/ })).toBeNull();
  });

  it("plays the row's path and opens it on a tap", () => {
    setup();
    fireEvent.click(row(FIRST));
    expect(made.map((a) => a.src)).toEqual(["/audio/fixture-kas.m4a"]);
    expect(row(FIRST).getAttribute("aria-expanded")).toBe("true");
    expect(slow()).toBeTruthy();
  });

  it("plays again on a second tap and keeps the row open", () => {
    setup();
    fireEvent.click(row(FIRST));
    fireEvent.click(row(FIRST));
    expect(made.map((a) => a.src)).toEqual(["/audio/fixture-kas.m4a", "/audio/fixture-kas.m4a"]);
    expect(row(FIRST).getAttribute("aria-expanded")).toBe("true");
  });

  it("closes the first row and pauses its clip when a second row is tapped", () => {
    setup();
    fireEvent.click(row(FIRST));
    pause.mockClear();
    fireEvent.click(row(SECOND));
    expect(pause).toHaveBeenCalledOnce();
    expect(row(FIRST).getAttribute("aria-expanded")).toBe("false");
    expect(row(SECOND).getAttribute("aria-expanded")).toBe("true");
    expect(within(list()).getAllByRole("button", { name: "Play slowly" })).toHaveLength(1);
  });

  it("plays the open row's clip at rate 0.65 on Slow", () => {
    setup();
    fireEvent.click(row(SECOND));
    fireEvent.click(slow());
    expect(made.at(-1)?.src).toBe("/audio/fixture-jah.m4a");
    expect(made.at(-1)?.playbackRate).toBe(0.65);
  });

  it("renders the report slot in the open row only", () => {
    setup();
    fireEvent.click(row(FIRST));
    const reports = within(list()).getAllByRole("button", { name: /^Report/ });
    expect(reports).toHaveLength(1);
    expect(reports[0]?.closest("li")).toBe(row(FIRST).closest("li"));
  });

  it("opens a row without audio, with no Play, no circle and no Slow", () => {
    const { "Jah, natuke.": _omit, ...audio } = AUDIO_FIXTURE;
    setup(audio);
    const plain = row("Jah, natuke. Yes, a little.");
    expect(plain.querySelector("svg")).toBeNull();
    fireEvent.click(plain);
    expect(made).toHaveLength(0);
    expect(plain.getAttribute("aria-expanded")).toBe("true");
    expect(within(list()).queryByRole("button", { name: "Play slowly" })).toBeNull();
    expect(within(list()).getByRole("button", { name: "Report jah-natuke" })).toBeTruthy();
  });

  it("shows the playing state on the circle at normal speed and not on Slow", () => {
    setup();
    const first = row(FIRST);
    const circle = () => first.querySelector("span[aria-hidden='true']");
    expect(first.getAttribute("data-state")).toBe("idle");
    fireEvent.click(first);
    expect(first.getAttribute("data-state")).toBe("playing");
    expect(circle()?.className).toContain("bg-brand text-brand-ink");
    expect(slow().getAttribute("data-state")).toBe("idle");
    expect(slow().className).not.toContain("bg-brand text-brand-ink");
  });

  it("shows the playing state on Slow and not on the circle while the slow clip plays", () => {
    setup();
    fireEvent.click(row(FIRST));
    fireEvent.click(slow());
    expect(slow().getAttribute("data-state")).toBe("playing");
    expect(slow().className).toContain("bg-brand text-brand-ink");
    expect(row(FIRST).getAttribute("data-state")).toBe("idle");
    expect(row(FIRST).querySelector("span[aria-hidden='true']")?.className).not.toContain(
      "bg-brand text-brand-ink",
    );
    act(() => {
      made.at(-1)?.dispatchEvent(new Event("ended"));
    });
    expect(slow().getAttribute("data-state")).toBe("idle");
  });
});
