// @vitest-environment jsdom
import "fake-indexeddb/auto";

import { type IDBPDatabase, openDB } from "idb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { lesson } from "@/client/__fixtures__/sync";
import { DEVICE_SETTINGS_KEY } from "@/client/device-settings";
import { clearLocalData, prepareLogOut, strictJson } from "@/client/local-data";
import type * as QueueModule from "@/client/queue";
import { emptyQueue, openQueue, queueFor } from "@/client/queue";

const getSession = vi.hoisted(() => vi.fn());
vi.mock("./auth-client", () => ({ authClient: { getSession } }));

// Only the failure cases swap in a broken queue; the rest run against the real one.
vi.mock("./queue", async (importActual) => {
  const actual = await importActual<typeof QueueModule>();
  return { ...actual, queueFor: vi.fn(actual.queueFor), emptyQueue: vi.fn(actual.emptyQueue) };
});

let counter = 0;
function freshUser(): string {
  counter += 1;
  return `local-data-user-${counter}`;
}

const dbName = (userId: string): string => `veidi-queue-${userId}`;

async function openRaw(userId: string): Promise<IDBPDatabase> {
  return openDB(dbName(userId), 1, {
    upgrade(db) {
      if (!db.objectStoreNames.contains("outbox"))
        db.createObjectStore("outbox", { keyPath: "id" });
    },
  });
}

/** Writes rows through a raw connection and closes it again. */
async function seedRaw(userId: string, count: number): Promise<void> {
  const db = await openRaw(userId);
  for (let i = 0; i < count; i += 1) await db.put("outbox", lesson(i));
  db.close();
}

async function enqueueTwo(userId: string): Promise<void> {
  const queue = queueFor(userId);
  await queue.enqueue(lesson(1));
  await queue.enqueue(lesson(2));
}

/** A request that fires `error` to every listener added for it, as a failing open or delete does. */
function erroringRequest(error: DOMException): IDBOpenDBRequest {
  const request = new IDBOpenDBRequest();
  Object.assign(request, { readyState: "done", error });
  request.addEventListener = (type: string, listener: unknown) => {
    if (type === "error")
      queueMicrotask(() => {
        (listener as EventListener)(new Event("error"));
      });
  };
  return request;
}

function failOpen(name = "UnknownError"): void {
  vi.spyOn(indexedDB, "open").mockImplementation(() =>
    erroringRequest(new DOMException("x", name)),
  );
}

/** Keeps the database in place so a raw connection can read what the rows look like afterwards. */
function skipDelete(): void {
  vi.spyOn(indexedDB, "deleteDatabase").mockImplementation(() => new IDBOpenDBRequest());
}

async function unhandledDuring(run: () => Promise<void>): Promise<unknown[]> {
  const seen: unknown[] = [];
  const onUnhandled = (reason: unknown): void => {
    seen.push(reason);
  };
  process.on("unhandledRejection", onUnhandled);
  try {
    await run();
    await new Promise((resolve) => setImmediate(resolve));
  } finally {
    process.off("unhandledRejection", onUnhandled);
  }
  return seen;
}

function withinOneSecond<T>(promise: Promise<T>): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => {
        reject(new Error("took over 1 s"));
      }, 1000),
    ),
  ]);
}

async function expectQueueWorks(userId: string): Promise<void> {
  const event = lesson(9);
  const queue = queueFor(userId);
  await withinOneSecond(queue.enqueue(event));
  expect(await withinOneSecond(queue.pending())).toEqual([event]);
}

beforeEach(() => {
  localStorage.clear();
  getSession.mockReset();
  getSession.mockRejectedValue(new TypeError("offline"));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.mocked(queueFor).mockReset();
});

describe("clearLocalData", () => {
  it("leaves no outbox rows and no device settings", async () => {
    const userId = freshUser();
    await enqueueTwo(userId);
    localStorage.setItem(DEVICE_SETTINGS_KEY, "{}");
    skipDelete();

    const result = await clearLocalData(userId);

    expect(result.rowsCleared).toBe(true);
    expect(result.settingsCleared).toBe(true);
    const raw = await openRaw(userId);
    expect(await raw.count("outbox")).toBe(0);
    raw.close();
    expect(localStorage.getItem(DEVICE_SETTINGS_KEY)).toBeNull();
  });

  it("keeps another user's rows", async () => {
    const userId = freshUser();
    const other = freshUser();
    await enqueueTwo(userId);
    await enqueueTwo(other);

    const result = await clearLocalData(userId);
    await result.deleteDone;

    expect(await queueFor(other).pending()).toHaveLength(2);
  });

  it("clears the rows and reports blocked while a raw second connection holds the database", async () => {
    const userId = freshUser();
    await enqueueTwo(userId);
    const held = await openRaw(userId);

    const result = await clearLocalData(userId);

    expect(await held.count("outbox")).toBe(0);
    expect(await result.deleted).toBe("blocked");
    let settled = false;
    void result.deleteDone.then(() => {
      settled = true;
    });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(settled).toBe(false);

    held.close();
    expect(await result.deleteDone).toBe("success");
    await expectQueueWorks(userId);
  });

  it("deletes the database even while another tab's queue holds it", async () => {
    const userId = freshUser();
    await enqueueTwo(userId);
    const otherTab = openQueue(dbName(userId));
    await otherTab.pending();

    const result = await clearLocalData(userId);

    expect(await result.deleted).toBe("success");
    await expect(otherTab.enqueue(lesson(5))).rejects.toThrow();
    await expectQueueWorks(userId);
  });

  it("reports error for both promises when deleteDatabase throws", async () => {
    vi.spyOn(indexedDB, "deleteDatabase").mockImplementation(() => {
      throw new Error("no deleting");
    });
    vi.spyOn(console, "warn").mockImplementation(() => undefined);

    const result = await clearLocalData(freshUser());

    expect(await result.deleted).toBe("error");
    expect(await result.deleteDone).toBe("error");
  });

  it("reports error for both promises when the delete request fires error", async () => {
    vi.spyOn(indexedDB, "deleteDatabase").mockImplementation(() =>
      erroringRequest(new DOMException("x", "UnknownError")),
    );

    const result = await clearLocalData(freshUser());

    expect(await result.deleted).toBe("error");
    expect(await result.deleteDone).toBe("error");
  });

  it("counts a version 1 database without an outbox store as emptied", async () => {
    const userId = freshUser();
    const db = await openDB(dbName(userId), 1);
    db.close();

    const result = await clearLocalData(userId);

    expect(result.rowsCleared).toBe(true);
  });

  it("reports rowsCleared false for an AbortError its own upgrade did not cause", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    failOpen("AbortError");

    const result = await clearLocalData(freshUser());

    expect(result.rowsCleared).toBe(false);
  });

  it("does not reject when localStorage throws, reports it and still empties the rows", async () => {
    const userId = freshUser();
    await enqueueTwo(userId);
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new Error("private mode");
    });
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    skipDelete();

    const result = await clearLocalData(userId);

    expect(result.settingsCleared).toBe(false);
    expect(result.rowsCleared).toBe(true);
    const raw = await openRaw(userId);
    expect(await raw.count("outbox")).toBe(0);
    raw.close();
  });

  it("does not reject when the database cannot be opened, and still removes settings and asks for the delete", async () => {
    const userId = freshUser();
    localStorage.setItem(DEVICE_SETTINGS_KEY, "{}");
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    failOpen();
    const deleteDatabase = vi.spyOn(indexedDB, "deleteDatabase");

    const result = await clearLocalData(userId);

    expect(result.rowsCleared).toBe(false);
    expect(localStorage.getItem(DEVICE_SETTINGS_KEY)).toBeNull();
    expect(deleteDatabase).toHaveBeenCalledWith(dbName(userId));
  });

  it("gives up on an emptyQueue that never settles at 2 s, with the settings already gone", async () => {
    const userId = freshUser();
    localStorage.setItem(DEVICE_SETTINGS_KEY, "{}");
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    vi.mocked(emptyQueue).mockReturnValueOnce(new Promise<void>(() => undefined));
    const deleteDatabase = vi.spyOn(indexedDB, "deleteDatabase");

    let result: Awaited<ReturnType<typeof clearLocalData>> | undefined;
    void clearLocalData(userId).then((r) => {
      result = r;
    });
    await vi.advanceTimersByTimeAsync(1900);
    expect(result).toBeUndefined();
    expect(localStorage.getItem(DEVICE_SETTINGS_KEY)).toBeNull();

    await vi.advanceTimersByTimeAsync(600);
    expect(result?.rowsCleared).toBe(false);
    expect(deleteDatabase).toHaveBeenCalledWith(dbName(userId));
  });

  it("counts an emptyQueue that resolves at 1.9 s as emptied", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    vi.mocked(emptyQueue).mockReturnValueOnce(
      new Promise<void>((resolve) => {
        setTimeout(resolve, 1900);
      }),
    );

    let result: Awaited<ReturnType<typeof clearLocalData>> | undefined;
    void clearLocalData(freshUser()).then((r) => {
      result = r;
    });
    await vi.advanceTimersByTimeAsync(1900);

    expect(result?.rowsCleared).toBe(true);
  });

  it("leaves a queue that works again after a clear with two rows", async () => {
    const userId = freshUser();
    await enqueueTwo(userId);

    await clearLocalData(userId);

    await expectQueueWorks(userId);
  });

  it("leaves a queue that works again after a clear with no database, and nothing unhandled", async () => {
    const userId = freshUser();

    const unhandled = await unhandledDuring(async () => {
      const result = await clearLocalData(userId);
      expect(result.rowsCleared).toBe(true);
    });

    expect(unhandled).toEqual([]);
    await expectQueueWorks(userId);
  });

  it("creates no database when emptying a user that has none, and nothing unhandled", async () => {
    const userId = freshUser();

    const unhandled = await unhandledDuring(() => emptyQueue(userId));

    expect(unhandled).toEqual([]);
    const names = (await indexedDB.databases()).map((d) => d.name);
    expect(names).not.toContain(dbName(userId));
  });

  it("empties the rows even when queueFor holds a queue whose open failed", async () => {
    const userId = freshUser();
    await seedRaw(userId, 2);
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const open = vi.spyOn(indexedDB, "open");
    failOpen();
    // Caches the rejected queue in queueFor.
    expect((await prepareLogOut(userId)).unsent).toBe("unreachable");
    open.mockRestore();
    const held = await openRaw(userId);

    const unhandled = await unhandledDuring(async () => {
      const result = await clearLocalData(userId);
      expect(result.rowsCleared).toBe(true);
    });

    expect(unhandled).toEqual([]);
    expect(await held.count("outbox")).toBe(0);
    held.close();
  });

  it("removes the database from the browser when nothing else holds it", async () => {
    const userId = freshUser();
    await enqueueTwo(userId);

    await clearLocalData(userId);

    await vi.waitFor(async () => {
      const names = (await indexedDB.databases()).map((d) => d.name);
      expect(names).not.toContain(dbName(userId));
    });
  });
});

describe("strictJson", () => {
  it.each([
    ["an empty body", "", ""],
    ["the JSON null", "null", null],
    ["a session", '{"user":{"id":"u1"}}', { user: { id: "u1" } }],
    ["an html page", "<html>", "<html>"],
  ])("reads %s", (_n, text, expected) => {
    expect(strictJson(text)).toEqual(expected);
  });
});
