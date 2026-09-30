// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SHADOWING_LINE_FIXTURE } from "./__fixtures__/shadowing";
import { ShadowingCard } from "./shadowing-card";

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

function setup(props: { autoplay?: boolean; slowSrc?: string } = {}) {
  const onDone = vi.fn();
  const { autoplay, slowSrc } = props;
  render(
    <ShadowingCard
      line={{ ...SHADOWING_LINE_FIXTURE, ...(slowSrc ? { slowSrc } : {}) }}
      onDone={onDone}
      {...(autoplay === undefined ? {} : { autoplay })}
    />,
  );
  return { onDone };
}

describe("shadowing card", () => {
  it("shows the label, the Estonian line, the note and Done", () => {
    setup();
    expect(screen.getByText("Shadowing · speak along with the audio, three times")).toBeTruthy();
    expect(screen.getByText(SHADOWING_LINE_FIXTURE.et)).toBeTruthy();
    expect(
      screen.getByText(
        "Copy the melody and the long sounds, not only the words. Start slow, then normal speed.",
      ),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Done" })).toBeTruthy();
  });

  it("has the kit audio pair with accessible names", () => {
    setup();
    expect(screen.getByRole("button", { name: "Play" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Play slowly" })).toBeTruthy();
  });

  it("autoplays slow on mount, at 0.65 speed when there is no slow recording", () => {
    setup();
    expect(played).toHaveLength(1);
    expect(played[0]?.getAttribute("src")).toBe(SHADOWING_LINE_FIXTURE.audioSrc);
    expect(played[0]?.playbackRate).toBe(0.65);
  });

  it("autoplays the slow recording when there is one", () => {
    setup({ slowSrc: "/audio/fixture-shadow-slow.m4a" });
    expect(played).toHaveLength(1);
    expect(played[0]?.getAttribute("src")).toBe("/audio/fixture-shadow-slow.m4a");
  });

  it("does not autoplay when autoplay is off, and Play plays at normal speed", () => {
    setup({ autoplay: false });
    expect(played).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: "Play" }));
    expect(played).toHaveLength(1);
    expect(played[0]?.playbackRate).toBe(1);
  });

  it("makes the Estonian line the largest text on the card", () => {
    setup();
    expect(screen.getByText(SHADOWING_LINE_FIXTURE.et).className).toContain("text-3xl");
    const label = screen.getByText(/^Shadowing/).className;
    const note = screen.getByText(/^Copy the melody/).className;
    expect(label).toContain("text-sm");
    expect(note).toContain("text-base");
  });

  it("calls onDone when Done is pressed", () => {
    const { onDone } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});
