import "fake-indexeddb/auto";

import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FakeServer } from "@/client/__fixtures__/fake-server";
import { clearProgressStore, stopProgressSync } from "@/client/progress-store";
import { type EventQueue, openQueue } from "@/client/queue";
import { type UseProgress, useProgress } from "@/client/use-progress";
import { AT, CONTENT, lessonEvent } from "@/domain/__fixtures__/reducer-content";

let dbCount = 0;
let queue: EventQueue;

beforeEach(() => {
  queue = openQueue(`progress-store-${String(dbCount++)}`);
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(() => {
  clearProgressStore();
  queue.close();
  vi.restoreAllMocks();
});

// Counts the listeners added per event type, so a second engine would show.
class CountingTarget extends EventTarget {
  added: Record<string, number> = {};
  removed: Record<string, number> = {};
  override addEventListener(...args: Parameters<EventTarget["addEventListener"]>): void {
    this.added[args[0]] = (this.added[args[0]] ?? 0) + 1;
    super.addEventListener(...args);
  }
  override removeEventListener(...args: Parameters<EventTarget["removeEventListener"]>): void {
    this.removed[args[0]] = (this.removed[args[0]] ?? 0) + 1;
    super.removeEventListener(...args);
  }
}

// The server, plus a count of its GETs.
function countingServer() {
  const server = new FakeServer();
  const counts = { gets: 0 };
  const fetchFn: typeof fetch = (input, init) => {
    if (init?.method !== "POST") counts.gets += 1;
    return server.fetch(input, init);
  };
  return { server, counts, fetchFn };
}

// Mounts a screen and keeps every render, so the first one can be checked.
function mountScreen(
  fetchFn: typeof fetch,
  userId = "user-a",
  target = new CountingTarget(),
  outbox = queue,
) {
  const renders: UseProgress[] = [];
  const hook = renderHook(() => {
    const progress = useProgress({
      content: CONTENT,
      userId,
      queue: outbox,
      fetch: fetchFn,
      target,
      now: () => AT,
      syncOptions: { debounceMs: 1, intervalMs: 60_000, backoffBaseMs: 5, backoffMaxMs: 20 },
    });
    renders.push(progress);
    return progress;
  });
  return { ...hook, renders, target };
}

async function loaded(screen: ReturnType<typeof mountScreen>): Promise<void> {
  await waitFor(() => {
    expect(screen.result.current.isServerLoaded).toBe(true);
  });
}

const settle = () => new Promise((r) => setTimeout(r, 50));

describe("progress store across screens", () => {
  it("loads a second screen for the same user on its first render with the first one's state", async () => {
    const { fetchFn } = countingServer();
    const first = mountScreen(fetchFn);
    await loaded(first);
    act(() => {
      first.result.current.record({ kind: "lesson", ref: "u01-1", data: {} });
    });
    const before = first.result.current;
    first.unmount();

    const second = mountScreen(fetchFn);
    const [firstRender] = second.renders;
    expect(firstRender?.isLoaded).toBe(true);
    expect(firstRender?.isServerLoaded).toBe(true);
    expect(firstRender?.state).toBe(before.state);
    expect(firstRender?.testEvents).toBe(before.testEvents);
    expect(firstRender?.status).toEqual(before.status);
  });

  it("refreshes once in the background on a new screen and applies new server events", async () => {
    const { server, counts, fetchFn } = countingServer();
    const first = mountScreen(fetchFn);
    await loaded(first);
    await settle();
    expect(counts.gets).toBe(1);
    first.unmount();

    server.events.push(lessonEvent("u01-1"));
    const second = mountScreen(fetchFn);
    expect(second.result.current.state.cards["u01-tere"]).toBeUndefined();
    await waitFor(() => {
      expect(second.result.current.state.cards["u01-tere"]).toBeDefined();
    });
    await settle();
    expect(counts.gets).toBe(2);
  });

  it("starts a different user empty and not loaded", async () => {
    const { fetchFn } = countingServer();
    const first = mountScreen(fetchFn, "user-a");
    await loaded(first);
    act(() => {
      first.result.current.record({ kind: "lesson", ref: "u01-1", data: {} });
    });
    first.unmount();

    // User b's own server and outbox are empty: anything shown would be user a's.
    const outboxB = openQueue(`progress-store-b-${String(dbCount++)}`);
    const other = mountScreen(countingServer().fetchFn, "user-b", new CountingTarget(), outboxB);
    const [firstRender] = other.renders;
    expect(firstRender?.isLoaded).toBe(false);
    expect(firstRender?.state.cards).toEqual({});
    await waitFor(() => {
      expect(other.result.current.isLoaded).toBe(true);
    });
    expect(other.result.current.state.cards).toEqual({});
    outboxB.close();
  });

  it("shows an answer recorded on one screen on the screen open beside it and on the next", async () => {
    const { fetchFn } = countingServer();
    const first = mountScreen(fetchFn);
    const beside = mountScreen(fetchFn);
    await loaded(first);
    let recorded: unknown;
    act(() => {
      first.result.current.record({ kind: "lesson", ref: "u01-1", data: {} });
      recorded = first.result.current.record({
        kind: "test",
        ref: "unit",
        data: { unit: 1, mode: "gate", asked: ["u01-tere"], almost: [], missed: [] },
      });
    });
    expect(beside.result.current.state.cards["u01-tere"]).toBeDefined();
    expect(beside.result.current.testEvents).toEqual([recorded]);
    first.unmount();
    beside.unmount();

    const next = mountScreen(fetchFn);
    expect(next.renders[0]?.state.cards["u01-tere"]).toBeDefined();
    expect(next.renders[0]?.testEvents).toEqual([recorded]);
  });

  it("runs one sync engine per user that keeps sending after its screen unmounts", async () => {
    const { server, fetchFn } = countingServer();
    const target = new CountingTarget();
    const first = mountScreen(fetchFn, "user-a", target);
    const beside = mountScreen(fetchFn, "user-a", target);
    await loaded(first);
    let event: unknown;
    act(() => {
      event = first.result.current.record({ kind: "lesson", ref: "u01-1", data: {} });
    });
    first.unmount();
    beside.unmount();
    const next = mountScreen(fetchFn, "user-a", target);
    await loaded(next);

    await waitFor(() => {
      expect(server.events).toEqual([event]);
    });
    expect(target.added.pagehide).toBe(1);
    expect(target.removed.pagehide).toBeUndefined();
    clearProgressStore();
    expect(target.removed.pagehide).toBe(1);
  });

  it("starts a fresh sync engine on the next screen after the last one halted", async () => {
    const server = new FakeServer();
    let refuse = true;
    const fetchFn: typeof fetch = (input, init) =>
      init?.method === "POST" && refuse
        ? Promise.resolve(new Response("signed out", { status: 401 }))
        : server.fetch(input, init);
    const first = mountScreen(fetchFn);
    await loaded(first);
    let event: unknown;
    act(() => {
      event = first.result.current.record({ kind: "lesson", ref: "u01-1", data: {} });
    });
    await waitFor(() => {
      expect(first.result.current.status.state).toBe("halted");
    });
    const before = first.result.current.state;
    first.unmount();

    refuse = false;
    const next = mountScreen(fetchFn);
    expect(next.renders[0]?.state).toBe(before);
    await waitFor(() => {
      expect(server.events).toEqual([event]);
      expect(next.result.current.status).toEqual({ state: "idle", pending: 0 });
    });
    expect(await queue.pending()).toEqual([]);
  });
});

describe("stopping the sync for a save", () => {
  // A server whose POSTs hang until released, so one can be caught in flight.
  function holdingServer() {
    const server = new FakeServer();
    const posts: AbortSignal[] = [];
    let hold = true;
    const fetchFn: typeof fetch = (input, init) => {
      if (init?.method !== "POST") return server.fetch(input, init);
      const { signal } = init;
      if (signal) posts.push(signal);
      if (!hold) return server.fetch(input, init);
      return new Promise((_resolve, reject) => {
        signal?.addEventListener("abort", () => {
          reject(new DOMException("aborted", "AbortError"));
        });
      });
    };
    const release = () => {
      hold = false;
    };
    return { server, posts, fetchFn, release };
  }

  it("aborts the request in flight, sends nothing more and keeps the progress shown", async () => {
    const { server, posts, fetchFn, release } = holdingServer();
    const screen = mountScreen(fetchFn);
    await loaded(screen);
    let event: unknown;
    act(() => {
      event = screen.result.current.record({ kind: "lesson", ref: "u01-1", data: {} });
    });
    await waitFor(() => {
      expect(posts).toHaveLength(1);
    });
    const before = screen.result.current;

    act(() => {
      stopProgressSync();
    });
    expect(posts[0]?.aborted).toBe(true);
    release();
    act(() => {
      screen.target.dispatchEvent(new Event("online"));
    });
    await settle();
    expect(posts).toHaveLength(1);
    expect(server.events).toEqual([]);
    expect(screen.result.current.state).toBe(before.state);
    expect(screen.result.current.isLoaded).toBe(true);
    expect(await queue.pending()).toEqual([event]);
  });

  it("syncs again on the next screen for the same user", async () => {
    const { server, posts, fetchFn, release } = holdingServer();
    const first = mountScreen(fetchFn);
    await loaded(first);
    let event: unknown;
    act(() => {
      event = first.result.current.record({ kind: "lesson", ref: "u01-1", data: {} });
    });
    await waitFor(() => {
      expect(posts).toHaveLength(1);
    });
    act(() => {
      stopProgressSync();
    });
    first.unmount();

    release();
    const next = mountScreen(fetchFn);
    await waitFor(() => {
      expect(server.events).toEqual([event]);
      expect(next.result.current.status).toEqual({ state: "idle", pending: 0 });
    });
    expect(await queue.pending()).toEqual([]);
  });

  it("syncs an answer recorded after the stop on the same screen", async () => {
    const { server, posts, fetchFn, release } = holdingServer();
    const screen = mountScreen(fetchFn);
    await loaded(screen);
    act(() => {
      stopProgressSync();
    });
    release();
    let event: unknown;
    act(() => {
      event = screen.result.current.record({ kind: "lesson", ref: "u01-1", data: {} });
    });
    await waitFor(() => {
      expect(server.events).toEqual([event]);
    });
    expect(posts.length).toBeGreaterThan(0);
  });
});
