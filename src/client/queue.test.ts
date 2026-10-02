import "fake-indexeddb/auto";

import { openDB } from "idb";
import { afterEach, describe, expect, it, vi } from "vitest";

import { fakeTarget, ok } from "@/client/__fixtures__/sync";
import { emptyQueue, type EventQueue, forgetQueue, openQueue, queueFor } from "@/client/queue";
import { createSync } from "@/client/sync";
import type { ProgressEvent } from "@/contracts/events";

function id(n: number): string {
  return `018f0000-0000-7000-8000-${n.toString(16).padStart(12, "0")}`;
}

function lesson(n: number, at: number): ProgressEvent {
  return {
    id: id(n),
    at,
    offsetMin: 180,
    kind: "lesson",
    ref: "unit-01-lesson-01",
    data: {},
  };
}

let counter = 0;
const opened: EventQueue[] = [];
function freshQueue(): { name: string; queue: EventQueue } {
  counter += 1;
  const name = `queue-test-${counter}`;
  const queue = openQueue(name);
  opened.push(queue);
  return { name, queue };
}

afterEach(() => {
  vi.useRealTimers();
  opened.splice(0).forEach((q) => {
    q.close();
  });
  vi.restoreAllMocks();
});

describe("event queue", () => {
  it("returns an enqueued event unchanged, offsetMin included", async () => {
    const { queue } = freshQueue();
    const event = lesson(1, 1000);
    await queue.enqueue(event);
    expect(await queue.pending()).toEqual([event]);
  });

  it("keeps one row when the same id is enqueued twice", async () => {
    const { queue } = freshQueue();
    await queue.enqueue(lesson(1, 1000));
    await queue.enqueue(lesson(1, 1000));
    expect(await queue.pending()).toHaveLength(1);
  });

  it("orders pending by at, then by id", async () => {
    const { queue } = freshQueue();
    await queue.enqueue(lesson(3, 2000));
    await queue.enqueue(lesson(2, 1000));
    await queue.enqueue(lesson(1, 2000));
    const ids = (await queue.pending()).map((e) => e.id);
    expect(ids).toEqual([id(2), id(1), id(3)]);
  });

  it("removes acknowledged events and keeps the rest", async () => {
    const { queue } = freshQueue();
    await queue.enqueue(lesson(1, 1000));
    await queue.enqueue(lesson(2, 2000));
    await queue.ack([id(1), id(99)]);
    expect((await queue.pending()).map((e) => e.id)).toEqual([id(2)]);
  });

  it("keeps events across reopening the database", async () => {
    const { name, queue } = freshQueue();
    await queue.enqueue(lesson(1, 1000));
    queue.close();
    const again = openQueue(name);
    opened.push(again);
    expect(await again.pending()).toHaveLength(1);
  });

  it("does not share events between databases with different names", async () => {
    const a = freshQueue().queue;
    const b = freshQueue().queue;
    await a.enqueue(lesson(1, 1000));
    expect(await b.pending()).toEqual([]);
  });

  it("drops and logs a corrupted row, still returning the valid ones", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { name, queue } = freshQueue();
    await queue.enqueue(lesson(1, 1000));
    const raw = await openDB(name, 1);
    await raw.put("outbox", { id: id(2), at: 1500, kind: "lesson" });
    raw.close();

    expect((await queue.pending()).map((e) => e.id)).toEqual([id(1)]);
    expect(warn).toHaveBeenCalledOnce();

    warn.mockClear();
    expect((await queue.pending()).map((e) => e.id)).toEqual([id(1)]);
    expect(warn).not.toHaveBeenCalled();
  });

  it("rejects an event that fails the schema instead of storing it", async () => {
    const { queue } = freshQueue();
    const bad = { ...lesson(1, 1000), offsetMin: undefined } as unknown as ProgressEvent;
    await expect(queue.enqueue(bad)).rejects.toThrow();
    expect(await queue.pending()).toEqual([]);
  });

  it("keeps one queue per user id and no events shared between users", async () => {
    const a = queueFor("queue-test-user-a");
    const b = queueFor("queue-test-user-b");
    opened.push(a, b);
    expect(queueFor("queue-test-user-a")).toBe(a);
    expect(b).not.toBe(a);
    await a.enqueue(lesson(1, 1000));
    expect(await b.pending()).toEqual([]);
    expect(await a.pending()).toHaveLength(1);
  });

  it("rejects an empty user id", () => {
    expect(() => queueFor("")).toThrow();
  });

  it("returns a new queue after forgetQueue", () => {
    const first = queueFor("queue-test-forget");
    forgetQueue("queue-test-forget");
    const second = queueFor("queue-test-forget");
    opened.push(second);
    expect(second).not.toBe(first);
  });

  it("leaves nothing pending after emptyQueue", async () => {
    const q = queueFor("queue-test-empty");
    opened.push(q);
    await q.enqueue(lesson(1, 1000));
    await q.enqueue(lesson(2, 2000));
    await emptyQueue("queue-test-empty");
    expect(await q.pending()).toEqual([]);
  });
});

describe("a queue another tab deletes", () => {
  it("lets deleteDatabase succeed, and the next queueFor opens afresh", async () => {
    const userId = "queue-test-delete";
    const held = queueFor(userId);
    await held.enqueue(lesson(1, 1000));

    const outcome = await deleteDatabase(userId);
    expect(outcome).toBe("success");

    const fresh = queueFor(userId);
    opened.push(fresh);
    expect(fresh).not.toBe(held);
    await fresh.enqueue(lesson(2, 2000));
    expect((await fresh.pending()).map((e) => e.id)).toEqual([id(2)]);
  });

  it("drives a live engine to retrying with nothing pending, then idle, and keeps a later answer in the new queue", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval"] });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const userId = "queue-test-engine";
    const captured = queueFor(userId);
    await captured.enqueue(lesson(1, 1000));
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockImplementationOnce(async () => {
        await deleteDatabase(userId);
        return ok();
      })
      .mockImplementation(() => Promise.resolve(ok()));
    const sync = createSync({ queue: captured, userId, fetch: fetchMock, target: fakeTarget() });
    sync.start();

    await sync.flush();
    expect(warn).toHaveBeenCalledWith("Event sync failed, will retry", expect.anything());
    expect(sync.status()).toEqual({ state: "retrying", pending: 0 });

    await vi.advanceTimersByTimeAsync(2000);
    await vi.waitFor(() => {
      expect(sync.status()).toEqual({ state: "idle", pending: 0 });
    });

    // The captured queue is dead, so ack() cannot remove a later answer from the reopened one.
    const reopened = queueFor(userId);
    opened.push(reopened);
    const event = lesson(2, 2000);
    await reopened.enqueue(event);
    sync.notify(event);
    await sync.flush();
    expect(sync.status().state).toBe("retrying");
    expect(await queueFor(userId).pending()).toEqual([event]);
    sync.stop();
  });
});

function deleteDatabase(userId: string): Promise<"success" | "error" | "blocked"> {
  const request = indexedDB.deleteDatabase(`veidi-queue-${userId}`);
  return new Promise((resolve) => {
    for (const type of ["success", "error", "blocked"] as const) {
      request.addEventListener(type, () => {
        resolve(type);
      });
    }
  });
}
