// @vitest-environment jsdom
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type * as LocalDataModule from "@/client/local-data";
import { emptyState } from "@/domain/reducer";

import {
  advance,
  expectCleared,
  expectNotCleared,
  never,
  NO_SESSION,
  offlineMessage,
  type Path,
  PATHS,
  progressOf,
  REJECTED,
  resetLogOutMocks,
  SIGN_OUT_OK,
  startLogOut,
} from "./settings-entry.fixtures";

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
vi.mock("@/client/use-progress", () => ({ useProgress: () => progressOf(emptyState()) }));

let SettingsEntry: () => React.JSX.Element | null;

beforeEach(async () => {
  // A fresh module per test resets the once-per-module log out flag.
  vi.resetModules();
  ({ SettingsEntry } = await import("./settings-entry"));
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  resetLogOutMocks(m);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const start = (path: Path) => startLogOut(m, SettingsEntry, path);
const cleared = () => {
  expectCleared(m);
};
const notCleared = () => {
  expectNotCleared(m);
};

describe.each(PATHS)("log out timing, %s", (path) => {
  it("waits 5 s for the session check, and not longer", async () => {
    m.signOut.mockImplementation(REJECTED);
    m.getSession.mockImplementation(never);
    await start(path);
    await advance(4900);
    expect(offlineMessage()).toBeNull();
    await advance(200);
    notCleared();
  });

  it("accepts a no-session answer that arrives at 4.9 s", async () => {
    m.signOut.mockImplementation(REJECTED);
    m.getSession.mockImplementation(
      () =>
        new Promise((resolve) =>
          setTimeout(() => {
            resolve(NO_SESSION);
          }, 4900),
        ),
    );
    await start(path);
    await advance(4901);
    cleared();
  });

  it("waits 10 s for a sign-out and asks the session check after", async () => {
    m.signOut.mockImplementation(never);
    await start(path);
    await advance(9900);
    expect(m.getSession).not.toHaveBeenCalled();
    expect(m.clearLocalData).not.toHaveBeenCalled();
    await advance(200);
    expect(m.getSession).toHaveBeenCalledTimes(1);
  });

  it("takes a sign-out that resolves at 9.9 s as done, with no session check", async () => {
    m.signOut.mockImplementation(
      () =>
        new Promise((resolve) =>
          setTimeout(() => {
            resolve(SIGN_OUT_OK);
          }, 9900),
        ),
    );
    await start(path);
    await advance(9901);
    expect(m.getSession).not.toHaveBeenCalled();
    cleared();
  });

  it("aborts the sign-out request at 10 s, not before", async () => {
    m.signOut.mockImplementation(never);
    await start(path);
    const options = m.signOut.mock.calls[0]?.[0] as { fetchOptions: { signal: AbortSignal } };
    await advance(9900);
    expect(options.fetchOptions.signal.aborted).toBe(false);
    await advance(200);
    expect(options.fetchOptions.signal.aborted).toBe(true);
  });

  it("ignores a late sign-out success after the session check found a session", async () => {
    let finish: (value: unknown) => void = () => undefined;
    m.signOut.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    await start(path);
    await advance(10_001);
    notCleared();
    await advance(2000);
    finish(SIGN_OUT_OK);
    await advance(50_000);
    notCleared();
  });

  it.each([
    [
      "resolves with an error",
      (finish: (v: unknown) => void) => {
        finish({ data: null, error: { status: 500 } });
      },
    ],
    [
      "rejects",
      (_finish: (v: unknown) => void, fail: (e: unknown) => void) => {
        fail(new Error("aborted"));
      },
    ],
  ])("does nothing more when the late sign-out %s", async (_n, end) => {
    let finish: (value: unknown) => void = () => undefined;
    let fail: (reason: unknown) => void = () => undefined;
    m.signOut.mockImplementation(
      () =>
        new Promise((resolve, reject) => {
          finish = resolve;
          fail = reject;
        }),
    );
    await start(path);
    await advance(10_001);
    await advance(2000);
    end(finish, fail);
    await advance(50_000);
    notCleared();
  });

  it("clears once, by the session check, when the late sign-out resolves after no session", async () => {
    let finish: (value: unknown) => void = () => undefined;
    m.signOut.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    m.getSession.mockResolvedValue(NO_SESSION);
    await start(path);
    await advance(10_001);
    await advance(2000);
    finish(SIGN_OUT_OK);
    await advance(1000);
    cleared();
  });
});
