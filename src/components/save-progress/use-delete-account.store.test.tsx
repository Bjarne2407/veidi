// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FakeServer } from "@/client/__fixtures__/fake-server";
import type * as LocalDataModule from "@/client/local-data";
import { clearLocalData } from "@/client/local-data";
import { clearProgressStore, refresh, snapshotFor } from "@/client/progress-store";
import type { EventQueue } from "@/client/queue";
import { CONTENT } from "@/domain/__fixtures__/reducer-content";

import { useDeleteAccount } from "./use-delete-account";
import {
  answerDeletes,
  CLEARED,
  DELETED,
  freshUser,
  replace,
  resetDelete,
  sessionOf,
  sessions,
  value,
} from "./use-delete-account.fixtures";

vi.mock("@/client/auth-client", () => ({ authClient: { getSession: vi.fn() } }));
vi.mock("@/client/local-data", async (importActual) => {
  const actual = await importActual<typeof LocalDataModule>();
  return { ...actual, clearLocalData: vi.fn(actual.clearLocalData) };
});

const outbox: EventQueue = {
  enqueue: () => Promise.resolve(),
  pending: () => Promise.resolve([]),
  ack: () => Promise.resolve(),
  close: () => undefined,
};

// Keeps the listeners still attached, by type: a running sync engine holds some.
class ListeningTarget extends EventTarget {
  attached = new Set<string>();
  private ids = new Map<unknown, number>();
  private key(type: string, listener: unknown): string {
    if (!this.ids.has(listener)) this.ids.set(listener, this.ids.size);
    return `${type}#${String(this.ids.get(listener))}`;
  }
  override addEventListener(...args: Parameters<EventTarget["addEventListener"]>): void {
    this.attached.add(this.key(args[0], args[1]));
    super.addEventListener(...args);
  }
  override removeEventListener(...args: Parameters<EventTarget["removeEventListener"]>): void {
    this.attached.delete(this.key(args[0], args[1]));
    super.removeEventListener(...args);
  }
}

let user: string;

/** Loads the user's progress into the store, as a learner screen before Settings would. */
async function seedStore() {
  const target = new ListeningTarget();
  refresh(user, CONTENT, { queue: outbox, fetch: new FakeServer().fetch, target });
  await vi.waitFor(() => {
    expect(snapshotFor(user, CONTENT).isLoaded).toBe(true);
  });
  expect([...target.attached].some((key) => key.startsWith("pagehide#"))).toBe(true);
  return target;
}

beforeEach(() => {
  user = freshUser();
  resetDelete();
});

afterEach(() => {
  clearProgressStore();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("account deletion and the progress kept in memory", () => {
  it("empties the progress store and stops its sync engine before clearing the device", async () => {
    const target = await seedStore();
    const loadedAtClear: boolean[] = [];
    vi.mocked(clearLocalData).mockImplementation(() => {
      loadedAtClear.push(snapshotFor(user, CONTENT).isLoaded);
      return Promise.resolve(CLEARED);
    });
    sessions(value(sessionOf(user)));
    answerDeletes(DELETED);
    const { result } = renderHook(() => useDeleteAccount(user));
    let done: boolean | undefined;
    await act(async () => {
      done = await result.current.onConfirm();
    });
    expect(done).toBe(true);
    expect(replace).toHaveBeenCalledWith("/");
    expect(loadedAtClear).toEqual([false]);
    expect(snapshotFor(user, CONTENT).isLoaded).toBe(false);
    expect(snapshotFor(user, CONTENT).state.cards).toEqual({});
    expect([...target.attached]).toEqual([]);
  });

  it("empties the progress store before going home when another user is signed in", async () => {
    const target = await seedStore();
    sessions(value(sessionOf("someone-else")));
    const { result } = renderHook(() => useDeleteAccount(user));
    let done: boolean | undefined;
    await act(async () => {
      done = await result.current.onConfirm();
    });
    expect(done).toBe(true);
    expect(replace).toHaveBeenCalledWith("/");
    expect(clearLocalData).not.toHaveBeenCalled();
    expect(snapshotFor(user, CONTENT).isLoaded).toBe(false);
    expect([...target.attached]).toEqual([]);
  });

  it("keeps the progress store when the server refuses the deletion", async () => {
    await seedStore();
    sessions(value(sessionOf(user)));
    answerDeletes(() => Promise.resolve(new Response("no", { status: 500 })));
    const { result } = renderHook(() => useDeleteAccount(user));
    let done: boolean | undefined;
    await act(async () => {
      done = await result.current.onConfirm();
    });
    expect(done).toBe(false);
    expect(replace).not.toHaveBeenCalled();
    expect(snapshotFor(user, CONTENT).isLoaded).toBe(true);
  });
});
