import "fake-indexeddb/auto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { fakeTarget, lesson, ok } from "@/client/__fixtures__/sync";
import { type EventQueue, openQueue } from "@/client/queue";
import { createSync, type Sync } from "@/client/sync";
import type { ProgressEvent } from "@/contracts/events";

let counter = 0;
let queue: EventQueue;
let sync: Sync | undefined;

async function fill(count: number): Promise<ProgressEvent[]> {
  const events = Array.from({ length: count }, (_, i) => lesson(i));
  for (const e of events) await queue.enqueue(e);
  return events;
}

function make(fetchMock: typeof fetch, target = fakeTarget()): ReturnType<typeof fakeTarget> {
  sync = createSync({
    queue,
    userId: "user-a",
    fetch: fetchMock,
    target,
    debounceMs: 100,
    intervalMs: 10_000,
    backoffBaseMs: 1000,
    backoffMaxMs: 8000,
  });
  return target;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval"] });
  counter += 1;
  queue = openQueue(`sync-test-${counter}`);
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(() => {
  sync?.stop();
  sync = undefined;
  queue.close();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("event sync user guard", () => {
  it("does not re-send an event acked while the first outbox read was still in flight", async () => {
    const event = lesson(1);
    await queue.enqueue(event);
    let release!: (events: ProgressEvent[]) => void;
    let reads = 0;
    const slowFirst: EventQueue = {
      ...queue,
      pending: () => {
        reads += 1;
        if (reads > 1) return queue.pending();
        return new Promise((resolve) => {
          release = resolve;
        });
      },
    };
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(() => Promise.resolve(ok()));
    const target = fakeTarget();
    sync = createSync({ queue: slowFirst, userId: "user-a", fetch: fetchMock, target });
    sync.start();
    await sync.flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    release([event]);
    await vi.advanceTimersByTimeAsync(0);
    target.fire("pagehide");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("sends X-Veidi-User on every POST, the keepalive included", async () => {
    await fill(1);
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response("{}", { status: 500 }))
      .mockImplementation(() => Promise.resolve(ok()));
    const target = make(fetchMock);
    sync?.start();
    await sync?.flush();
    await vi.advanceTimersByTimeAsync(1000);
    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
    sync?.notify(lesson(50));
    target.fire("pagehide");
    expect(fetchMock).toHaveBeenCalledTimes(3);
    for (const call of fetchMock.mock.calls) {
      expect(new Headers(call[1]?.headers).get("X-Veidi-User")).toBe("user-a");
    }
    expect(new Headers(fetchMock.mock.calls[2]?.[1]?.headers).get("Content-Type")).toBe(
      "text/plain",
    );
  });

  it.each([401, 409])("halts for good on a %i and keeps the outbox", async (status) => {
    const events = await fill(2);
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response("{}", { status }));
    const target = make(fetchMock);
    sync?.start();
    await sync?.flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(sync?.status()).toEqual({ state: "halted", pending: 2 });
    expect(console.warn).toHaveBeenCalledTimes(1);

    target.fire("pagehide");
    target.fire("online");
    sync?.notify(lesson(77));
    await vi.advanceTimersByTimeAsync(60_000);
    sync?.start();
    await vi.advanceTimersByTimeAsync(60_000);
    await sync?.flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(sync?.status().state).toBe("halted");
    expect(await queue.pending()).toEqual(events);
  });

  it("still retries after a 500", async () => {
    await fill(1);
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response("{}", { status: 500 }));
    make(fetchMock);
    sync?.start();
    await sync?.flush();
    expect(sync?.status().state).toBe("retrying");
    await vi.advanceTimersByTimeAsync(1000);
    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
  });
});
