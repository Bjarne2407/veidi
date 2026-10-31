// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FakeServer } from "@/client/__fixtures__/fake-server";
import type * as LocalDataModule from "@/client/local-data";
import type * as ProgressStoreModule from "@/client/progress-store";
import type { EventQueue } from "@/client/queue";
import { CONTENT } from "@/domain/__fixtures__/reducer-content";

import { resetLogOutMocks, settle, tapLogOut } from "./settings-entry.fixtures";

// Hoisted, so the factories keep the same mocks across vi.resetModules().
const m = vi.hoisted(() => ({
  useSession: vi.fn(),
  signOut: vi.fn(),
  getSession: vi.fn(),
  clearLocalData: vi.fn(),
  prepareLogOut: vi.fn(),
  locationReplace: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn() }) }));
vi.mock("@/client/env", () => ({ clientEnv: { NEXT_PUBLIC_COMMIT: "abcdef1234" } }));
vi.mock("@/client/auth-client", () => ({
  authClient: { useSession: m.useSession, signOut: m.signOut, getSession: m.getSession },
}));
vi.mock("@/client/local-data", async (importActual) => ({
  ...(await importActual<typeof LocalDataModule>()),
  clearLocalData: m.clearLocalData,
  prepareLogOut: m.prepareLogOut,
}));

let SettingsEntry: () => React.JSX.Element | null;
let store: typeof ProgressStoreModule;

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

/** Loads u1's progress into the store, as a learner screen before Settings would. */
async function seedStore() {
  const target = new ListeningTarget();
  store.refresh("u1", CONTENT, { queue: outbox, fetch: new FakeServer().fetch, target });
  await vi.waitFor(() => {
    expect(store.snapshotFor("u1", CONTENT).isLoaded).toBe(true);
  });
  return target;
}

beforeEach(async () => {
  // A fresh module per test resets the once-per-module log out flag; the store comes
  // from the same fresh graph, so it is the one Settings clears.
  vi.resetModules();
  ({ SettingsEntry } = await import("./settings-entry"));
  store = await import("@/client/progress-store");
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  resetLogOutMocks(m);
});

afterEach(() => {
  cleanup();
  store.clearProgressStore();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("log out and the progress kept in memory", () => {
  it("empties the progress store and stops its sync engine before clearing the device", async () => {
    const target = await seedStore();
    expect([...target.attached].some((key) => key.startsWith("pagehide#"))).toBe(true);
    const loadedAtClear: boolean[] = [];
    m.clearLocalData.mockImplementation(() => {
      loadedAtClear.push(store.snapshotFor("u1", CONTENT).isLoaded);
      return Promise.resolve({
        rowsCleared: true,
        settingsCleared: true,
        deleted: Promise.resolve("success"),
        deleteDone: Promise.resolve("success"),
      });
    });
    render(<SettingsEntry />);
    tapLogOut();
    await settle();
    expect(m.locationReplace).toHaveBeenCalledWith("/");
    expect(loadedAtClear).toEqual([false]);
    expect(store.snapshotFor("u1", CONTENT).isLoaded).toBe(false);
    expect(store.snapshotFor("u1", CONTENT).state.cards).toEqual({});
    // The sync engine's online and pagehide listeners are gone: it is stopped.
    expect([...target.attached]).toEqual([]);
  });

  it("keeps the progress store when the log out could not be shown", async () => {
    await seedStore();
    m.signOut.mockRejectedValue(new Error("offline"));
    m.getSession.mockRejectedValue(new Error("offline"));
    render(<SettingsEntry />);
    tapLogOut();
    await vi.waitFor(() => {
      expect(m.getSession).toHaveBeenCalled();
    });
    await settle();
    expect(m.locationReplace).not.toHaveBeenCalled();
    expect(store.snapshotFor("u1", CONTENT).isLoaded).toBe(true);
  });
});
