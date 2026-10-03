// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useClip } from "./use-clip";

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

const fire = (audio: HTMLMediaElement, type: "ended" | "error") => {
  act(() => {
    audio.dispatchEvent(new Event(type));
  });
};

describe("useClip", () => {
  it("starts idle and names the clip it plays", () => {
    const { result } = renderHook(() => useClip());
    expect(result.current.playing).toBeNull();
    act(() => {
      result.current.play("/a.mp3", "normal");
    });
    expect(result.current.playing).toEqual({ src: "/a.mp3", mode: "normal" });
    expect(played[0]!.src).toContain("/a.mp3");
    expect(played[0]!.playbackRate).toBe(1);
  });

  it("pauses the first clip when a second plays and names the second", () => {
    const { result } = renderHook(() => useClip());
    act(() => {
      result.current.play("/a.mp3", "normal");
    });
    pause.mockClear();
    act(() => {
      result.current.play("/b.mp3", "normal");
    });
    expect(pause).toHaveBeenCalledTimes(1);
    expect(pause.mock.contexts[0]).toBe(played[0]);
    expect(result.current.playing).toEqual({ src: "/b.mp3", mode: "normal" });
  });

  it("slows the clip to 0.65 when there is no slow recording", () => {
    const { result } = renderHook(() => useClip());
    act(() => {
      result.current.play("/a.mp3", "slow");
    });
    expect(played[0]!.src).toContain("/a.mp3");
    expect(played[0]!.playbackRate).toBe(0.65);
    expect(result.current.playing).toEqual({ src: "/a.mp3", mode: "slow" });
  });

  it("plays the slow recording at normal rate and still names src", () => {
    const { result } = renderHook(() => useClip());
    act(() => {
      result.current.play("/a.mp3", "slow", "/a-slow.mp3");
    });
    expect(played[0]!.src).toContain("/a-slow.mp3");
    expect(played[0]!.playbackRate).toBe(1);
    expect(result.current.playing).toEqual({ src: "/a.mp3", mode: "slow" });
  });

  it("goes idle when the clip ends", () => {
    const { result } = renderHook(() => useClip());
    act(() => {
      result.current.play("/a.mp3", "normal");
    });
    fire(played[0]!, "ended");
    expect(result.current.playing).toBeNull();
  });

  it("goes idle when the clip errors", () => {
    const { result } = renderHook(() => useClip());
    act(() => {
      result.current.play("/a.mp3", "normal");
    });
    fire(played[0]!, "error");
    expect(result.current.playing).toBeNull();
  });

  it("keeps the newer clip when a superseded one ends late", () => {
    const { result } = renderHook(() => useClip());
    act(() => {
      result.current.play("/a.mp3", "normal");
    });
    act(() => {
      result.current.play("/b.mp3", "normal");
    });
    fire(played[0]!, "ended");
    expect(result.current.playing).toEqual({ src: "/b.mp3", mode: "normal" });
  });

  it("keeps the newer clip when a superseded one's play rejects late", async () => {
    let reject: (e: Error) => void = () => undefined;
    const first = new Promise<void>((_, r) => {
      reject = r;
    });
    vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementationOnce(() => first);
    const { result } = renderHook(() => useClip());
    act(() => {
      result.current.play("/a.mp3", "normal");
    });
    act(() => {
      result.current.play("/b.mp3", "normal");
    });
    await act(async () => {
      reject(new Error("blocked"));
      await first.catch(() => undefined);
    });
    expect(result.current.playing).toEqual({ src: "/b.mp3", mode: "normal" });
  });

  it("pauses the clip when it unmounts", () => {
    const { result, unmount } = renderHook(() => useClip());
    act(() => {
      result.current.play("/a.mp3", "normal");
    });
    pause.mockClear();
    unmount();
    expect(pause).toHaveBeenCalled();
  });
});
