import "fake-indexeddb/auto";

import { openDB } from "idb";
import { afterEach, describe, expect, it, vi } from "vitest";

import { type EventQueue, openQueue, queueFor } from "@/client/queue";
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
});
