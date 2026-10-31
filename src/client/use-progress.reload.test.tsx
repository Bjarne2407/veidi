import "fake-indexeddb/auto";

import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FakeServer } from "@/client/__fixtures__/fake-server";
import { clearProgressStore } from "@/client/progress-store";
import { type EventQueue, openQueue } from "@/client/queue";
import { useProgress } from "@/client/use-progress";
import { CONTENT, lessonEvent } from "@/domain/__fixtures__/reducer-content";

let dbCount = 0;
let queue: EventQueue;

beforeEach(() => {
  queue = openQueue(`use-progress-reload-${String(dbCount++)}`);
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(() => {
  clearProgressStore();
  queue.close();
  vi.restoreAllMocks();
});

function mount(fetchFn: typeof fetch) {
  const target = new EventTarget();
  const hook = renderHook(() =>
    useProgress({
      content: CONTENT,
      userId: "user-a",
      queue,
      fetch: fetchFn,
      target,
      syncOptions: { debounceMs: 1, intervalMs: 60_000, backoffBaseMs: 5, backoffMaxMs: 20 },
    }),
  );
  return { ...hook, target };
}

describe("useProgress server reload", () => {
  it("loads server-only events when the browser comes online", async () => {
    const server = new FakeServer();
    server.online = false;
    const { result, target } = mount(server.fetch);
    await waitFor(() => {
      expect(result.current.isLoaded).toBe(true);
    });
    expect(result.current.isServerLoaded).toBe(false);
    server.events.push(lessonEvent("u01-1"));
    server.online = true;
    act(() => {
      target.dispatchEvent(new Event("online"));
    });
    await waitFor(() => {
      expect(result.current.isServerLoaded).toBe(true);
    });
    expect(result.current.state.cards["u01-tere"]).toBeDefined();
  });

  it("reloads after a successful flush when the load got a 503 while online", async () => {
    const server = new FakeServer();
    server.events.push(lessonEvent("u01-1"));
    let getsFail = true;
    const flaky: typeof fetch = (input, init) => {
      if (init?.method !== "POST" && getsFail) {
        return Promise.resolve(new Response("down", { status: 503 }));
      }
      return server.fetch(input, init);
    };
    const { result } = mount(flaky);
    await waitFor(() => {
      expect(result.current.isLoaded).toBe(true);
    });
    expect(result.current.isServerLoaded).toBe(false);
    expect(result.current.state.cards["u01-tere"]).toBeUndefined();
    getsFail = false;
    act(() => {
      result.current.record({ kind: "lesson", ref: "u02-1", data: {} });
    });
    await waitFor(() => {
      expect(result.current.isServerLoaded).toBe(true);
    });
    expect(result.current.state.cards["u01-tere"]).toBeDefined();
  });
});
