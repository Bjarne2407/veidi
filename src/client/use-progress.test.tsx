import "fake-indexeddb/auto";

import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { type EventQueue, openQueue, queueFor } from "@/client/queue";
import { useProgress, type UseProgressOptions } from "@/client/use-progress";
import { eventSchema, type ProgressEvent } from "@/contracts/events";
import { AT, CONTENT } from "@/domain/__fixtures__/reducer-content";

let dbCount = 0;
let dbName: string;
const queues: EventQueue[] = [];

function freshQueue(): EventQueue {
  const q = openQueue(dbName);
  queues.push(q);
  return q;
}

beforeEach(() => {
  dbName = `use-progress-${String(dbCount++)}`;
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(() => {
  queues.splice(0).forEach((q) => {
    q.close();
  });
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

class FakeServer {
  events: ProgressEvent[] = [];
  online = true;
  fetch: typeof fetch = (_input, init) => {
    if (!this.online) return Promise.reject(new TypeError("Failed to fetch"));
    if (init?.method === "POST") {
      const body = eventSchema
        .array()
        .parse((JSON.parse(init.body as string) as { events: unknown[] }).events);
      for (const e of body) if (!this.events.some((x) => x.id === e.id)) this.events.push(e);
      return Promise.resolve(Response.json({ accepted: body.length }));
    }
    return Promise.resolve(Response.json({ events: this.events }));
  };
}

const FAST = { debounceMs: 1, intervalMs: 60_000, backoffBaseMs: 5, backoffMaxMs: 20 };

function mount(server: FakeServer, queue: EventQueue, extra: Partial<UseProgressOptions> = {}) {
  const target = new EventTarget();
  const hook = renderHook(() =>
    useProgress({
      content: CONTENT,
      userId: "user-a",
      queue,
      fetch: server.fetch,
      target,
      syncOptions: FAST,
      ...extra,
    }),
  );
  return { ...hook, target };
}

const answer = (n: number) =>
  ({
    kind: "answer",
    ref: "u01-tere",
    data: { mode: "tiles", result: n % 2 ? "ok" : "wrong", rating: n % 2 ? 3 : 1, ms: 1000 + n },
  }) as const;

describe("useProgress record", () => {
  it("stamps a v7 id, the injected time and the offset, and updates state at once", async () => {
    const server = new FakeServer();
    const { result } = mount(server, freshQueue(), { now: () => AT });
    await waitFor(() => {
      expect(result.current.isLoaded).toBe(true);
    });
    let event!: ProgressEvent;
    act(() => {
      event = result.current.record({ kind: "lesson", ref: "u01-1", data: {} });
    });
    expect(eventSchema.parse(event)).toEqual(event);
    expect(event.id[14]).toBe("7");
    expect(event.at).toBe(AT);
    expect(result.current.state.cards["u01-tere"]).toBeDefined();
  });

  it.each([
    ["Europe/Tallinn", "2026-07-15T12:00:00Z", 180],
    ["Europe/Tallinn", "2026-01-15T12:00:00Z", 120],
    ["America/New_York", "2026-01-15T12:00:00Z", -300],
    ["UTC", "2026-01-15T12:00:00Z", 0],
  ])("stamps the %s offset for %s as %i minutes", async (zone, iso, expected) => {
    vi.stubEnv("TZ", zone);
    const server = new FakeServer();
    const { result } = mount(server, freshQueue(), { now: () => Date.parse(iso) });
    await waitFor(() => {
      expect(result.current.isLoaded).toBe(true);
    });
    let event!: ProgressEvent;
    act(() => {
      event = result.current.record({ kind: "lesson", ref: "u01-1", data: {} });
    });
    expect(event.offsetMin).toBe(expected);
    expect(Object.is(event.offsetMin, expected)).toBe(true);
  });

  it("sends an event recorded before the first load has finished", async () => {
    const server = new FakeServer();
    const queue = freshQueue();
    const { result } = mount(server, queue, { now: () => AT });
    expect(result.current.isLoaded).toBe(false);
    let event!: ProgressEvent;
    act(() => {
      event = result.current.record({ kind: "lesson", ref: "u01-1", data: {} });
    });
    await waitFor(async () => {
      expect(server.events).toEqual([event]);
      expect(await queue.pending()).toEqual([]);
    });
  });

  it("queues the event with its offset, then posts and acks it", async () => {
    const server = new FakeServer();
    server.online = false;
    const queue = freshQueue();
    const { result } = mount(server, queue, { now: () => AT });
    await waitFor(() => {
      expect(result.current.isLoaded).toBe(true);
    });
    let event!: ProgressEvent;
    act(() => {
      event = result.current.record({ kind: "lesson", ref: "u01-1", data: {} });
    });
    await waitFor(async () => {
      expect(await queue.pending()).toEqual([event]);
    });
    server.online = true;
    await waitFor(async () => {
      expect(server.events).toEqual([event]);
      expect(await queue.pending()).toEqual([]);
    });
  });

  it("keeps and sends an answer whose outbox write failed", async () => {
    const server = new FakeServer();
    const real = freshQueue();
    const failing: EventQueue = { ...real, enqueue: () => Promise.reject(new Error("quota")) };
    const { result } = mount(server, failing, { now: () => AT });
    await waitFor(() => {
      expect(result.current.isLoaded).toBe(true);
    });
    let event!: ProgressEvent;
    act(() => {
      event = result.current.record({ kind: "lesson", ref: "u01-1", data: {} });
    });
    expect(result.current.state.cards["u01-tere"]).toBeDefined();
    await waitFor(() => {
      expect(server.events).toEqual([event]);
    });
    expect(console.warn).toHaveBeenCalled();
  });

  it("reports retrying after a failed post", async () => {
    const server = new FakeServer();
    const { result } = mount(server, freshQueue());
    await waitFor(() => {
      expect(result.current.isLoaded).toBe(true);
    });
    server.online = false;
    act(() => {
      result.current.record({ kind: "lesson", ref: "u01-1", data: {} });
    });
    await waitFor(() => {
      expect(result.current.status.state).toBe("retrying");
    });
    expect(result.current.status.pending).toBe(1);
  });
});

describe("useProgress offline then online", () => {
  it("keeps five answers across a reload and syncs them once online", async () => {
    const server = new FakeServer();
    server.online = false;
    const first = mount(server, freshQueue());
    await waitFor(() => {
      expect(first.result.current.isLoaded).toBe(true);
    });
    act(() => {
      first.result.current.record({ kind: "lesson", ref: "u01-1", data: {} });
    });
    for (let n = 1; n <= 5; n++) {
      act(() => {
        first.result.current.record(answer(n));
      });
    }
    const before = first.result.current.state;
    expect(before.cards["u01-tere"]).toBeDefined();
    // Wait until the outbox holds all six, then "reload".
    const probe = freshQueue();
    await waitFor(async () => {
      expect(await probe.pending()).toHaveLength(6);
    });
    first.unmount();

    const second = mount(server, freshQueue());
    await waitFor(() => {
      expect(second.result.current.isLoaded).toBe(true);
    });
    expect(second.result.current.state).toEqual(before);

    server.online = true;
    act(() => {
      second.target.dispatchEvent(new Event("online"));
    });
    await waitFor(async () => {
      expect(server.events).toHaveLength(6);
      expect(await probe.pending()).toEqual([]);
    });
    expect(server.events.filter((e) => e.kind === "answer")).toHaveLength(5);
    second.unmount();

    const third = mount(server, freshQueue());
    await waitFor(() => {
      expect(third.result.current.isLoaded).toBe(true);
    });
    expect(third.result.current.state).toEqual(before);
  });
});

describe("useProgress user switch", () => {
  it("keeps the previous user's answers out of the next user's state and posts", async () => {
    let session = "a";
    const posts: { session: string; ids: string[] }[] = [];
    const stored: Record<string, ProgressEvent[]> = { a: [], b: [] };
    let online = false;
    const fetchBySession: typeof fetch = (_input, init) => {
      if (!online) return Promise.reject(new TypeError("Failed to fetch"));
      const mine = stored[session] ?? [];
      if (init?.method === "POST") {
        const body = eventSchema
          .array()
          .parse((JSON.parse(init.body as string) as { events: unknown[] }).events);
        posts.push({ session, ids: body.map((e) => e.id) });
        mine.push(...body);
        return Promise.resolve(Response.json({ accepted: body.length }));
      }
      return Promise.resolve(Response.json({ events: mine }));
    };
    const suffix = String(dbCount++);
    const userA = `a-${suffix}`;
    const userB = `b-${suffix}`;
    const target = new EventTarget();
    const { result, rerender } = renderHook(
      ({ userId }) =>
        useProgress({
          content: CONTENT,
          userId,
          fetch: fetchBySession,
          target,
          syncOptions: FAST,
        }),
      { initialProps: { userId: userA } },
    );
    await waitFor(() => {
      expect(result.current.isLoaded).toBe(true);
    });
    let aEvent!: ProgressEvent;
    act(() => {
      aEvent = result.current.record({ kind: "lesson", ref: "u01-1", data: {} });
    });
    expect(result.current.state.cards["u01-tere"]).toBeDefined();
    await waitFor(async () => {
      expect(await queueFor(userA).pending()).toHaveLength(1);
    });

    session = "b";
    rerender({ userId: userB });
    expect(result.current.state.cards["u01-tere"]).toBeUndefined();
    online = true;
    act(() => {
      target.dispatchEvent(new Event("online"));
    });
    await waitFor(() => {
      expect(result.current.isLoaded).toBe(true);
    });
    expect(result.current.state.cards["u01-tere"]).toBeUndefined();

    await new Promise((r) => setTimeout(r, 50));
    expect(posts).toEqual([]);
    expect(await queueFor(userB).pending()).toEqual([]);
    expect((await queueFor(userA).pending()).map((e) => e.id)).toEqual([aEvent.id]);

    let bEvent!: ProgressEvent;
    act(() => {
      bEvent = result.current.record({ kind: "lesson", ref: "u01-2", data: {} });
    });
    await waitFor(() => {
      expect(posts).toEqual([{ session: "b", ids: [bEvent.id] }]);
    });
  });
});
