// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AudioButton } from "./audio-button";

const played: HTMLMediaElement[] = [];
const pause = vi.fn();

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

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const play = () => screen.getByRole("button", { name: "Play" });
const slow = () => screen.getByRole("button", { name: "Play slowly" });
const state = (b: HTMLElement) => b.getAttribute("data-state");

describe("AudioButton", () => {
  it("goes idle, playing on click, idle when the audio ends", () => {
    render(<AudioButton src="/a.mp3" />);
    expect(state(play())).toBe("idle");
    fireEvent.click(play());
    expect(state(play())).toBe("playing");
    expect(played).toHaveLength(1);
    fireEvent(played[0]!, new Event("ended"));
    expect(state(play())).toBe("idle");
  });

  it("goes back to idle when the audio errors", () => {
    render(<AudioButton src="/a.mp3" />);
    fireEvent.click(play());
    fireEvent(played[0]!, new Event("error"));
    expect(state(play())).toBe("idle");
  });

  it("goes back to idle when play is rejected", async () => {
    vi.spyOn(HTMLMediaElement.prototype, "play").mockRejectedValue(new Error("blocked"));
    render(<AudioButton src="/a.mp3" />);
    fireEvent.click(play());
    await vi.waitFor(() => {
      expect(state(play())).toBe("idle");
    });
  });

  it("plays only one at a time and marks only the pressed button", () => {
    render(<AudioButton src="/a.mp3" />);
    fireEvent.click(play());
    fireEvent.click(slow());
    expect(state(play())).toBe("idle");
    expect(state(slow())).toBe("playing");
    expect(pause).toHaveBeenCalled();
    // the first clip ending late must not reset the second
    fireEvent(played[0]!, new Event("ended"));
    expect(state(slow())).toBe("playing");
  });

  it("plays the slow recording when given one", () => {
    render(<AudioButton src="/a.mp3" slowSrc="/a-slow.mp3" />);
    fireEvent.click(slow());
    expect(played[0]!.src).toContain("/a-slow.mp3");
    expect(played[0]!.playbackRate).toBe(1);
  });

  it("slows the normal recording when there is no slow one", () => {
    render(<AudioButton src="/a.mp3" />);
    fireEvent.click(slow());
    expect(played[0]!.src).toContain("/a.mp3");
    expect(played[0]!.playbackRate).toBe(0.65);
  });

  it("renders the slow button by default", () => {
    render(<AudioButton src="/a.mp3" />);
    expect(screen.queryByRole("button", { name: "Play slowly" })).not.toBeNull();
  });

  it("renders no slow button with slow={false}", () => {
    render(<AudioButton src="/a.mp3" slow={false} />);
    expect(screen.queryByRole("button", { name: "Play slowly" })).toBeNull();
    expect(screen.getAllByRole("button")).toHaveLength(1);
  });

  it("stops the audio when it unmounts", () => {
    const view = render(<AudioButton src="/a.mp3" />);
    fireEvent.click(play());
    pause.mockClear();
    view.unmount();
    expect(pause).toHaveBeenCalled();
  });

  it("renders the 56 px brand button with a 24 px icon at size medium", () => {
    render(<AudioButton src="/a.mp3" size="medium" />);
    expect(play().className).toContain("size-14");
    expect(play().className).toContain("bg-brand");
    expect(play().querySelector("svg")?.getAttribute("class")).toContain("size-6");
    expect(slow().className).toContain("size-11");
  });

  it("keeps focus off both buttons on press with keepFocus", () => {
    render(<AudioButton src="/a.mp3" keepFocus />);
    expect(fireEvent.mouseDown(play())).toBe(false);
    expect(fireEvent.mouseDown(slow())).toBe(false);
  });

  it("lets the buttons take focus on press by default", () => {
    render(<AudioButton src="/a.mp3" />);
    expect(fireEvent.mouseDown(play())).toBe(true);
    expect(fireEvent.mouseDown(slow())).toBe(true);
  });
});
