import "fake-indexeddb/auto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { type EventQueue, openQueue } from "@/client/queue";
import { loadProgress } from "@/client/sync";
import type { ProgressEvent } from "@/contracts/events";
import { AT, CONTENT, lessonEvent } from "@/domain/__fixtures__/reducer-content";

let dbCount = 0;
let queue: EventQueue;

beforeEach(() => {
  queue = openQueue(`load-test-${String(dbCount++)}`);
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(() => {
  queue.close();
  vi.restoreAllMocks();
});

function serverWith(events: ProgressEvent[]): typeof fetch {
  return vi.fn(() => Promise.resolve(Response.json({ events })));
}

describe("loadProgress", () => {
  it("shows a pending event the server does not have yet", async () => {
    await queue.enqueue(lessonEvent("u01-1"));
    const result = await loadProgress({ content: CONTENT, queue, fetch: serverWith([]) });
    expect(result.isServerLoaded).toBe(true);
    expect(result.events).toHaveLength(1);
    expect(result.state.cards["u01-tere"]).toBeDefined();
  });

  it("counts an event present on both sides once", async () => {
    const event = lessonEvent("u01-1");
    await queue.enqueue(event);
    const result = await loadProgress({ content: CONTENT, queue, fetch: serverWith([event]) });
    expect(result.events).toEqual([event]);
  });

  it("prefers the server copy when both sides hold the same id with different content", async () => {
    const pending = lessonEvent("u01-1");
    const server = { ...pending, offsetMin: pending.offsetMin + 60 };
    await queue.enqueue(pending);
    const result = await loadProgress({ content: CONTENT, queue, fetch: serverWith([server]) });
    expect(result.events).toHaveLength(1);
    expect(result.events[0]).toEqual(server);
  });

  it("shows server-only events and orders the union by time", async () => {
    const onServer = lessonEvent("u02-1", AT + 10);
    const pending = lessonEvent("u01-1", AT);
    await queue.enqueue(pending);
    const result = await loadProgress({ content: CONTENT, queue, fetch: serverWith([onServer]) });
    expect(result.events).toEqual([pending, onServer]);
    expect(result.state.cards["u02-kohv"]).toBeDefined();
    expect(result.state.cards["u01-tere"]).toBeDefined();
  });

  it("still returns the server events when reading the outbox fails", async () => {
    const onServer = lessonEvent("u02-1", AT);
    const broken: EventQueue = { ...queue, pending: () => Promise.reject(new Error("blocked")) };
    const result = await loadProgress({
      content: CONTENT,
      queue: broken,
      fetch: serverWith([onServer]),
    });
    expect(result.isServerLoaded).toBe(true);
    expect(result.events).toEqual([onServer]);
    expect(console.warn).toHaveBeenCalled();
  });

  it.each([
    ["a network error", () => Promise.reject(new Error("offline"))],
    ["a 500", () => Promise.resolve(new Response("no", { status: 500 }))],
    ["an invalid body", () => Promise.resolve(Response.json({ nope: true }))],
  ])("falls back to the pending events on %s", async (_name, respond) => {
    await queue.enqueue(lessonEvent("u01-1"));
    const result = await loadProgress({
      content: CONTENT,
      queue,
      fetch: vi.fn(respond),
    });
    expect(result.isServerLoaded).toBe(false);
    expect(result.events).toHaveLength(1);
    expect(result.state.cards["u01-tere"]).toBeDefined();
    expect(console.warn).toHaveBeenCalled();
  });
});
