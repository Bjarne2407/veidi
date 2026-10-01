// @vitest-environment jsdom
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type * as LocalDataModule from "@/client/local-data";
import { strictJson } from "@/client/local-data";
import { emptyState } from "@/domain/reducer";

import {
  advance,
  ERRORED,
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
  sessionOf,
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

describe.each(PATHS)("log out failures, %s", (path) => {
  it.each([
    ["a rejected sign-out", REJECTED],
    ["a sign-out error", ERRORED],
  ])(
    "with %s and the session still there, clears nothing and shows the message",
    async (_n, out) => {
      m.signOut.mockImplementation(out);
      await start(path);
      notCleared();
    },
  );

  it.each([
    ["a rejected sign-out", REJECTED],
    ["a sign-out error", ERRORED],
  ])("with %s and a session check that fails, clears nothing", async (_n, out) => {
    m.signOut.mockImplementation(out);
    m.getSession.mockImplementation(REJECTED);
    await start(path);
    notCleared();
  });

  it.each([
    ["a rejected sign-out", REJECTED],
    ["a sign-out error", ERRORED],
  ])(
    "with %s and a server error on the session check, never reads it as no session",
    async (_n, out) => {
      m.signOut.mockImplementation(out);
      m.getSession.mockResolvedValue({ data: null, error: { status: 500 } });
      await start(path);
      notCleared();
    },
  );

  it.each([
    ["a rejected sign-out", REJECTED],
    ["a sign-out error", ERRORED],
  ])(
    "with %s and a session check that never answers, shows the message after 5 s",
    async (_n, out) => {
      m.signOut.mockImplementation(out);
      m.getSession.mockImplementation(never);
      await start(path);
      expect(offlineMessage()).toBeNull();
      await advance(5001);
      notCleared();
    },
  );

  it.each([
    ["a rejected sign-out", REJECTED],
    ["a sign-out error", ERRORED],
  ])("with %s but no session after all, clears and reloads", async (_n, out) => {
    m.signOut.mockImplementation(out);
    m.getSession.mockResolvedValue(NO_SESSION);
    await start(path);
    cleared();
  });

  it.each([
    ["a rejected sign-out", REJECTED],
    ["a sign-out error", ERRORED],
  ])("with %s and a session for user u2, counts as signed out", async (_n, out) => {
    m.signOut.mockImplementation(out);
    m.getSession.mockResolvedValue(sessionOf("u2"));
    await start(path);
    cleared();
  });

  it.each([
    ["an html page", { data: "<html>…", error: null }],
    ["a user with no id", { data: { user: {} }, error: null }],
    ["an empty body", { data: "", error: null }],
    ["a user with an empty id", { data: { user: { id: "" } }, error: null }],
    ["a user with a numeric id", { data: { user: { id: 2 } }, error: null }],
    ["no error field", { data: null }],
  ])("does not read %s from the session check as signed out", async (_n, session) => {
    m.signOut.mockImplementation(REJECTED);
    m.getSession.mockResolvedValue(session);
    await start(path);
    notCleared();
  });

  it.each([
    ["an html page", { data: "<html>…", error: null }],
    ["no data", { data: null, error: null }],
    ["an empty body", { data: "", error: null }],
    ["success false", { data: { success: false }, error: null }],
    ["no error field", { data: { success: true } }],
  ])("asks the session check when the sign-out answer is %s", async (_n, answer) => {
    m.signOut.mockResolvedValue(answer);
    await start(path);
    expect(m.getSession).toHaveBeenCalledTimes(1);
    notCleared();
  });

  it.each([
    ["an html page", { data: "<html>…", error: null }],
    ["no data", { data: null, error: null }],
    ["success false", { data: { success: false }, error: null }],
  ])("clears when the sign-out answer is %s and there is no session", async (_n, answer) => {
    m.signOut.mockResolvedValue(answer);
    m.getSession.mockResolvedValue(NO_SESSION);
    await start(path);
    cleared();
  });

  it("asks the session check with the strict session parser", async () => {
    m.signOut.mockImplementation(REJECTED);
    m.getSession.mockResolvedValue(NO_SESSION);
    await start(path);
    expect(m.getSession).toHaveBeenCalledWith({ fetchOptions: { jsonParser: strictJson } });
  });

  it("does not ask the session check after a sign-out that went through", async () => {
    await start(path);
    expect(m.getSession).not.toHaveBeenCalled();
    cleared();
  });
});
