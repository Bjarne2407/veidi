import "fake-indexeddb/auto";

import { v7 as uuidv7 } from "uuid";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { type EventQueue, openQueue } from "@/client/queue";
import { createSync, type Sync } from "@/client/sync";
import type { ProgressEvent } from "@/contracts/events";

function lesson(n: number): ProgressEvent {
  return {
    id: uuidv7(),
    at: 1_700_000_000_000 + n,
    offsetMin: 180,
    kind: "lesson",
    ref: "unit-01-lesson-01",
    data: {},
  };
}

type Listener = () => void;
function fakeTarget(): {
  addEventListener: (t: string, l: Listener) => void;
  removeEventListener: (t: string, l: Listener) => void;
  fire: (t: string) => void;
} {
  const map = new Map<string, Set<Listener>>();
  return {
    addEventListener: (t, l) => {
      map.set(t, (map.get(t) ?? new Set()).add(l));
    },
    removeEventListener: (t, l) => {
      map.get(t)?.delete(l);
    },
    fire: (t) => {
      map.get(t)?.forEach((l) => {
        l();
      });
    },
  };
}

const ok = (): Response => new Response(JSON.stringify({ inserted: 1 }), { status: 200 });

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

describe("event sync", () => {
  it("acks nothing until a 2xx: fails twice, then succeeds", async () => {
    const events = await fill(3);
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(new TypeError("offline"))
      .mockResolvedValueOnce(new Response("{}", { status: 500 }))
      .mockImplementation(() => Promise.resolve(ok()));
    make(fetchMock);
    sync?.start();

    await sync?.flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(await queue.pending()).toEqual(events);
    expect(sync?.status().state).toBe("retrying");

    await vi.advanceTimersByTimeAsync(1000);
    await vi.waitFor(() => {
      expect(console.warn).toHaveBeenCalledTimes(2);
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(await queue.pending()).toEqual(events);

    await vi.advanceTimersByTimeAsync(2000);
    await vi.waitFor(() => {
      expect(sync?.status()).toEqual({ state: "idle", pending: 0 });
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(await queue.pending()).toEqual([]);
  });

  it("treats a 400 as failure and keeps the events", async () => {
    const events = await fill(2);
    make(vi.fn<typeof fetch>().mockResolvedValue(new Response("{}", { status: 400 })));
    await sync?.flush();
    expect(await queue.pending()).toEqual(events);
    expect(sync?.status().state).toBe("retrying");
  });

  it("sends 450 events as batches of 200, 200 and 50", async () => {
    const events = await fill(450);
    const sizes: number[] = [];
    const bodies: { events: unknown[] }[] = [];
    make(
      vi.fn<typeof fetch>().mockImplementation((_url, init) => {
        const body = JSON.parse(init?.body as string) as { events: unknown[] };
        bodies.push(body);
        sizes.push(body.events.length);
        return Promise.resolve(ok());
      }),
    );
    await sync?.flush();
    expect(sizes).toEqual([200, 200, 50]);
    expect(bodies[0]?.events).toEqual(events.slice(0, 200));
    expect(await queue.pending()).toEqual([]);
  });

  it("coalesces several notify calls into one request", async () => {
    await fill(1);
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(() => Promise.resolve(ok()));
    make(fetchMock);
    sync?.notify();
    sync?.notify();
    sync?.notify();
    await vi.advanceTimersByTimeAsync(99);
    expect(fetchMock).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(10);
    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
  });

  it("flushes when the browser comes online", async () => {
    await fill(1);
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(() => Promise.resolve(ok()));
    const target = make(fetchMock);
    sync?.start();
    target.fire("online");
    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
  });

  it("flushes on the interval", async () => {
    await fill(1);
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(() => Promise.resolve(ok()));
    make(fetchMock);
    sync?.start();
    await vi.advanceTimersByTimeAsync(10_000);
    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
  });

  it("calls fetch synchronously on pagehide, including events only passed to notify", async () => {
    const events = await fill(2);
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(new TypeError("offline"))
      .mockImplementation(() => Promise.resolve(ok()));
    const target = make(fetchMock);
    sync?.start();
    await sync?.flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const extra = lesson(99);
    sync?.notify(extra);
    target.fire("pagehide");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const init = fetchMock.mock.calls[1]?.[1];
    expect(init?.keepalive).toBe(true);
    expect(new Headers(init?.headers).get("Content-Type")).toBe("text/plain");
    expect(JSON.parse(init?.body as string)).toEqual({ events: [...events, extra] });
    expect(await queue.pending()).toEqual(events);
  });

  it("keeps the pagehide body under 60,000 UTF-8 bytes with non-ASCII answers", () => {
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(() => Promise.resolve(ok()));
    const target = make(fetchMock);
    sync?.start();
    for (let n = 0; n < 100; n++) {
      sync?.notify({
        id: uuidv7(),
        at: 1_700_000_000_000 + n,
        offsetMin: 180,
        kind: "answer",
        ref: "unit-01-item-01",
        data: { mode: "produce", result: "ok", rating: 3, ms: 1000, answer: "õ".repeat(500) },
      });
    }
    target.fire("pagehide");
    const init = fetchMock.mock.calls[0]?.[1];
    const body = init?.body as string;
    expect(new TextEncoder().encode(body).length).toBeLessThan(60_000);
    const sent = (JSON.parse(body) as { events: unknown[] }).events.length;
    expect(sent).toBeGreaterThan(0);
    expect(sent).toBeLessThan(100);
  });

  it("caps the retry delay at backoffMaxMs", async () => {
    await fill(1);
    const fetchMock = vi.fn<typeof fetch>().mockRejectedValue(new TypeError("offline"));
    make(fetchMock);
    sync?.start();
    await sync?.flush();
    // Delays 1000, 2000, 4000, 8000 (the cap), then 8000 again.
    for (const delay of [1000, 2000, 4000, 8000]) {
      const calls = fetchMock.mock.calls.length;
      await vi.advanceTimersByTimeAsync(delay - 1);
      expect(fetchMock).toHaveBeenCalledTimes(calls);
      await vi.advanceTimersByTimeAsync(1);
      await vi.waitFor(() => {
        expect(fetchMock).toHaveBeenCalledTimes(calls + 1);
      });
    }
    const calls = fetchMock.mock.calls.length;
    await vi.advanceTimersByTimeAsync(7999);
    expect(fetchMock).toHaveBeenCalledTimes(calls);
    await vi.advanceTimersByTimeAsync(1);
    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(calls + 1);
    });
  });

  it("joins two concurrent flush calls into a single fetch", async () => {
    await fill(1);
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(() => Promise.resolve(ok()));
    make(fetchMock);
    await Promise.all([sync?.flush(), sync?.flush()]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("still posts an event whose outbox write failed", async () => {
    const failing: EventQueue = {
      ...queue,
      enqueue: () => Promise.reject(new Error("quota")),
    };
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(() => Promise.resolve(ok()));
    sync = createSync({ queue: failing, fetch: fetchMock, target: fakeTarget(), debounceMs: 100 });
    const event = lesson(1);
    sync.notify(event);
    expect(sync.status().pending).toBe(1);
    await vi.advanceTimersByTimeAsync(100);
    await vi.waitFor(() => {
      expect(sync?.status()).toEqual({ state: "idle", pending: 0 });
    });
    expect(JSON.parse(fetchMock.mock.calls[0]?.[1]?.body as string)).toEqual({ events: [event] });
  });

  it("posts the in-memory events when reading the outbox fails", async () => {
    const broken: EventQueue = { ...queue, pending: () => Promise.reject(new Error("blocked")) };
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(() => Promise.resolve(ok()));
    sync = createSync({ queue: broken, fetch: fetchMock, target: fakeTarget(), debounceMs: 100 });
    const event = lesson(1);
    sync.notify(event);
    await sync.flush();
    expect(JSON.parse(fetchMock.mock.calls[0]?.[1]?.body as string)).toEqual({ events: [event] });
    expect(sync.status()).toEqual({ state: "idle", pending: 0 });
  });

  it("stops flushing after stop", async () => {
    await fill(1);
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(() => Promise.resolve(ok()));
    make(fetchMock);
    sync?.start();
    sync?.stop();
    await vi.advanceTimersByTimeAsync(20_000);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("cancels an in-flight flush on stop without acking, reposting or retrying", async () => {
    await fill(2);
    const fetchMock = vi.fn<typeof fetch>().mockImplementation((_url, init) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new DOMException("Aborted", "AbortError"));
        });
      });
    });
    make(fetchMock);
    sync?.start();
    const flushing = sync?.flush();
    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledOnce();
    });
    sync?.stop();
    await flushing;
    expect(fetchMock.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
    expect(await queue.pending()).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(console.warn).not.toHaveBeenCalled();
    expect(sync?.status().state).toBe("idle");
  });

  it("flushes again after stop then start", async () => {
    await fill(1);
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(() => Promise.resolve(ok()));
    make(fetchMock);
    sync?.start();
    sync?.stop();
    sync?.start();
    await sync?.flush();
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(await queue.pending()).toEqual([]);
  });
});
