// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { usePlayAll } from "./use-play-all";

const played: HTMLAudioElement[] = [];
const pause = vi.fn();
let rejectPlay = false;

beforeEach(() => {
  played.length = 0;
  pause.mockClear();
  rejectPlay = false;
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(function (
    this: HTMLMediaElement,
  ) {
    played.push(this);
    return rejectPlay ? Promise.reject(new Error("blocked")) : Promise.resolve();
  });
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(pause);
});

afterEach(() => {
  vi.restoreAllMocks();
});

const srcs = (list: HTMLAudioElement[]) => list.map((a) => a.getAttribute("src"));

describe("play all", () => {
  it("skips a line with no audio path", () => {
    const { result } = renderHook(() => usePlayAll(["/a.m4a", undefined, "/c.m4a"]));
    act(() => {
      result.current.start();
    });
    act(() => {
      played.at(-1)?.dispatchEvent(new Event("ended"));
    });
    expect(srcs(played)).toEqual(["/a.m4a", "/c.m4a"]);
    expect(result.current.index).toBe(2);
  });

  it("advances once when a line fires error and its play() rejects", async () => {
    rejectPlay = true;
    const { result } = renderHook(() => usePlayAll(["/a.m4a", "/b.m4a", "/c.m4a"]));
    act(() => {
      result.current.start();
    });
    act(() => {
      played.at(-1)?.dispatchEvent(new Event("error"));
    });
    await act(async () => {
      await Promise.resolve();
    });
    // The first line failed twice over; only the second line started, then the third
    // (its own play() also rejects, once).
    expect(srcs(played).slice(0, 2)).toEqual(["/a.m4a", "/b.m4a"]);
    expect(played.filter((a) => a.getAttribute("src") === "/b.m4a")).toHaveLength(1);
  });

  it("stops the chain and pauses when unmounted during playback", () => {
    const { result, unmount } = renderHook(() => usePlayAll(["/a.m4a", "/b.m4a"]));
    act(() => {
      result.current.start();
    });
    const first = played.at(-1);
    unmount();
    expect(pause).toHaveBeenCalled();
    first?.dispatchEvent(new Event("ended"));
    expect(played).toHaveLength(1);
  });
});
