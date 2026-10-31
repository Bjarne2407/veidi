import "fake-indexeddb/auto";

import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FakeServer } from "@/client/__fixtures__/fake-server";
import { clearProgressStore } from "@/client/progress-store";
import { type EventQueue, openQueue } from "@/client/queue";
import { useProgress } from "@/client/use-progress";
import { eventSchema } from "@/contracts/events";
import { AT, CONTENT, lessonEvent } from "@/domain/__fixtures__/reducer-content";

let dbCount = 0;
let queue: EventQueue;

beforeEach(() => {
  queue = openQueue(`use-progress-tests-${String(dbCount++)}`);
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(() => {
  clearProgressStore();
  queue.close();
  vi.restoreAllMocks();
});

const TEST_DATA = {
  unit: 1,
  mode: "gate" as const,
  asked: ["u01-tere", "u01-aitah"],
  almost: [],
  missed: ["u01-aitah"],
};

function mount(server: FakeServer, userId = "user-a") {
  return renderHook(
    ({ id }) =>
      useProgress({
        content: CONTENT,
        userId: id,
        queue,
        fetch: server.fetch,
        target: new EventTarget(),
        now: () => AT,
        syncOptions: { debounceMs: 1, intervalMs: 60_000, backoffBaseMs: 5, backoffMaxMs: 20 },
      }),
    { initialProps: { id: userId } },
  );
}

describe("useProgress test events", () => {
  it("exposes the loaded unit test events and nothing else", async () => {
    const server = new FakeServer();
    const loaded = eventSchema.parse({
      ...lessonEvent("u01-1"),
      id: "019a0000-0000-7000-8000-000000000009",
      kind: "test",
      ref: "unit",
      data: TEST_DATA,
    });
    server.events.push(lessonEvent("u01-1"), loaded);
    const { result } = mount(server);
    await waitFor(() => {
      expect(result.current.isServerLoaded).toBe(true);
    });
    expect(result.current.testEvents).toEqual([loaded]);
  });

  it("adds a recorded test event at once and drops them all for another user", async () => {
    const { result, rerender } = mount(new FakeServer());
    await waitFor(() => {
      expect(result.current.isLoaded).toBe(true);
    });
    expect(result.current.testEvents).toEqual([]);
    act(() => {
      result.current.record({ kind: "lesson", ref: "u01-1", data: {} });
    });
    let recorded: unknown;
    act(() => {
      recorded = result.current.record({ kind: "test", ref: "unit", data: TEST_DATA });
    });
    expect(result.current.testEvents).toEqual([recorded]);
    rerender({ id: "user-b" });
    expect(result.current.testEvents).toEqual([]);
  });
});
