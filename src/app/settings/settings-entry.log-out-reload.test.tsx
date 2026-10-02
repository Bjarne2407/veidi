// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type * as LocalDataModule from "@/client/local-data";
import { LOG_OUT_COPY } from "@/components/save-progress/copy";
import { emptyState } from "@/domain/reducer";

import {
  advance,
  expectCleared,
  hookValue,
  never,
  NO_SESSION,
  offlineMessage,
  type Path,
  progressOf,
  REJECTED,
  resetLogOutMocks,
  sessionOf,
  settle,
  SIGN_OUT_OK,
  startLogOut,
  tapLogOut,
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

describe("the guard, once per module and the reload wait", () => {
  it("keeps the guard until the session check answers, then releases it", async () => {
    m.signOut.mockImplementation(never);
    let answer: (value: unknown) => void = () => undefined;
    m.getSession.mockImplementation(
      () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
    );
    await start("nothing unsent");
    await advance(10_001);
    await advance(1000);
    tapLogOut();
    await settle();
    expect(m.prepareLogOut).toHaveBeenCalledTimes(1);
    answer(sessionOf("u1"));
    await settle();
    expect(offlineMessage()?.textContent).toBe(LOG_OUT_COPY.offline);
    tapLogOut();
    await settle();
    expect(m.prepareLogOut).toHaveBeenCalledTimes(2);
  });

  it("clears and reloads once when the session check says no session after a tap at 11 s", async () => {
    m.signOut.mockImplementation(never);
    let answer: (value: unknown) => void = () => undefined;
    m.getSession.mockImplementation(
      () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
    );
    await start("nothing unsent");
    await advance(11_000);
    tapLogOut();
    await settle();
    answer(NO_SESSION);
    await settle();
    cleared();
  });

  it("clears and reloads once when Settings is left and reopened", async () => {
    m.signOut.mockImplementation(REJECTED);
    m.getSession.mockResolvedValue(NO_SESSION);
    await start("nothing unsent");
    cleared();
    cleanup();
    render(<SettingsEntry />);
    tapLogOut();
    await settle();
    cleared();
  });

  const result = (deleteDone: Promise<"success" | "error">, deleted = "success") => ({
    rowsCleared: false,
    settingsCleared: true,
    deleted: Promise.resolve(deleted),
    deleteDone,
  });
  const after = (ms: number) =>
    new Promise<"success">((resolve) =>
      setTimeout(() => {
        resolve("success");
      }, ms),
    );

  it.each([
    ["success", "success"],
    ["a blocked first event", "blocked"],
  ])("waits for deleteDone before the reload with %s", async (_n, deleted) => {
    m.clearLocalData.mockImplementation(() => Promise.resolve(result(after(300), deleted)));
    await start("nothing unsent");
    await advance(299);
    expect(m.locationReplace).not.toHaveBeenCalled();
    await advance(2);
    expect(m.locationReplace).toHaveBeenCalledWith("/");
  });

  it("reloads after 1 s when deleteDone never settles", async () => {
    m.clearLocalData.mockImplementation(() => Promise.resolve(result(never())));
    await start("nothing unsent");
    await advance(900);
    expect(m.locationReplace).not.toHaveBeenCalled();
    await advance(200);
    expect(m.locationReplace).toHaveBeenCalledWith("/");
  });

  it("reloads without waiting on deleteDone when the rows are cleared", async () => {
    m.clearLocalData.mockImplementation(() =>
      Promise.resolve({ ...result(never()), rowsCleared: true }),
    );
    await start("nothing unsent");
    expect(m.locationReplace).toHaveBeenCalledWith("/");
  });

  it("still clears and reloads when the screen unmounts after the sign-out", async () => {
    let finish: (value: unknown) => void = () => undefined;
    m.signOut.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const view = render(<SettingsEntry />);
    tapLogOut();
    await settle();
    m.useSession.mockReturnValue(hookValue(null));
    view.rerender(<SettingsEntry />);
    expect(screen.queryByRole("button", { name: /^Log out$/ })).toBeNull();
    finish(SIGN_OUT_OK);
    await settle();
    cleared();
  });
});
