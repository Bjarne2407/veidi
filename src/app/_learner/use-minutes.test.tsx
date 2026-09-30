// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { fromMinutes, resetLastChosenMinutes, toMinutes, useMinutes } from "./use-minutes";

/** A fake /api/settings that remembers what was PUT, like the server does. */
function fakeSettings(initial: { minutes: number | null; retention: number }) {
  let saved = initial;
  const puts: unknown[] = [];
  const fetchMock = vi.fn((_url: string, init?: RequestInit) => {
    if (init?.method === "PUT") {
      saved = JSON.parse(init.body as string) as typeof saved;
      puts.push(saved);
    }
    return Promise.resolve(Response.json(saved));
  });
  vi.stubGlobal("fetch", fetchMock);
  return { puts, fetchMock };
}

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(() => {
  cleanup();
  resetLastChosenMinutes();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("useMinutes", () => {
  it("starts on 10 and then shows the saved value", async () => {
    fakeSettings({ minutes: 15, retention: 0.9 });
    const { result } = renderHook(() => useMinutes());
    expect(result.current.minutes).toBe(10);
    await waitFor(() => {
      expect(result.current.minutes).toBe(15);
    });
    expect(result.current.isLoaded).toBe(true);
  });

  it("shows a saved open session as 'open'", async () => {
    fakeSettings({ minutes: null, retention: 0.9 });
    const { result } = renderHook(() => useMinutes());
    await waitFor(() => {
      expect(result.current.minutes).toBe("open");
    });
  });

  it("saves a change with the whole settings object and a remount reads it back", async () => {
    const { puts } = fakeSettings({ minutes: 10, retention: 0.85 });
    const first = renderHook(() => useMinutes());
    await waitFor(() => {
      expect(first.result.current.isLoaded).toBe(true);
    });

    act(() => {
      first.result.current.setMinutes(5);
    });
    expect(first.result.current.minutes).toBe(5);
    await waitFor(() => {
      expect(puts).toEqual([{ minutes: 5, retention: 0.85 }]);
    });

    first.unmount();
    resetLastChosenMinutes(); // a page reload forgets the in-memory choice
    const reloaded = renderHook(() => useMinutes());
    expect(reloaded.result.current.minutes).toBe(10);
    await waitFor(() => {
      expect(reloaded.result.current.minutes).toBe(5);
    });
  });

  it("shows a choice made earlier on this page at once, without waiting for the settings", async () => {
    fakeSettings({ minutes: 10, retention: 0.9 });
    const first = renderHook(() => useMinutes());
    act(() => {
      first.result.current.setMinutes(5);
    });
    first.unmount();
    const next = renderHook(() => useMinutes());
    expect(next.result.current).toMatchObject({ minutes: 5, isLoaded: true });
    await waitFor(() => {
      expect(fetch).toHaveBeenCalled();
    });
    expect(next.result.current.minutes).toBe(5);
  });

  it("saves 'open' as null", async () => {
    const { puts } = fakeSettings({ minutes: 10, retention: 0.9 });
    const { result } = renderHook(() => useMinutes());
    await waitFor(() => {
      expect(result.current.isLoaded).toBe(true);
    });
    act(() => {
      result.current.setMinutes("open");
    });
    await waitFor(() => {
      expect(puts).toEqual([{ minutes: null, retention: 0.9 }]);
    });
  });

  it("keeps the local choice and warns when the save fails", async () => {
    const fetchMock = vi.fn((_url: string, init?: RequestInit) =>
      Promise.resolve(
        init?.method === "PUT"
          ? new Response("no", { status: 500 })
          : Response.json({ minutes: 10, retention: 0.9 }),
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const { result } = renderHook(() => useMinutes());
    await waitFor(() => {
      expect(result.current.isLoaded).toBe(true);
    });
    act(() => {
      result.current.setMinutes(15);
    });
    await waitFor(() => {
      expect(console.warn).toHaveBeenCalled();
    });
    expect(result.current.minutes).toBe(15);
  });

  it("stays on the default and warns when loading fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    const { result } = renderHook(() => useMinutes());
    await waitFor(() => {
      expect(result.current.isLoaded).toBe(true);
    });
    expect(result.current.minutes).toBe(10);
    expect(console.warn).toHaveBeenCalled();
  });
});

describe("minutes mapping", () => {
  it("round-trips the settings value and the picker value", () => {
    expect(toMinutes(null)).toBe("open");
    expect(fromMinutes("open")).toBeNull();
    expect(fromMinutes(toMinutes(5))).toBe(5);
  });
});
