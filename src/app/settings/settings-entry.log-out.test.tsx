// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type * as LocalDataModule from "@/client/local-data";
import { LOG_OUT_COPY } from "@/components/save-progress/copy";
import { emptyState } from "@/domain/reducer";

import {
  advance,
  never,
  offlineMessage,
  progressOf,
  resetLogOutMocks,
  settle,
  SIGN_OUT_OK,
  tapLogOut,
  tapLogOutAnyway,
  tapStay,
} from "./settings-entry.fixtures";

// Hoisted, so the factories keep the same mocks across vi.resetModules().
const m = vi.hoisted(() => ({
  useSession: vi.fn(),
  signOut: vi.fn(),
  getSession: vi.fn(),
  clearLocalData: vi.fn(),
  prepareLogOut: vi.fn(),
  locationReplace: vi.fn(),
  calls: [] as string[],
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
  m.calls.length = 0;
  m.signOut.mockImplementation(() => {
    m.calls.push("signOut");
    return Promise.resolve(SIGN_OUT_OK);
  });
  m.clearLocalData.mockImplementation((id: string) => {
    m.calls.push(`clear:${id}`);
    return Promise.resolve({
      rowsCleared: true,
      settingsCleared: true,
      deleted: Promise.resolve("success"),
      deleteDone: Promise.resolve("success"),
    });
  });
  m.locationReplace.mockImplementation((url: string) => {
    m.calls.push(`replace:${url}`);
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("log out", () => {
  it("signs out, then clears, then reloads when nothing is unsent", async () => {
    render(<SettingsEntry />);
    tapLogOut();
    await settle();
    expect(m.calls).toEqual(["signOut", "clear:u1", "replace:/"]);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("names the unsent answers and clears nothing until a choice", async () => {
    m.prepareLogOut.mockResolvedValue({ unsent: { total: 3, answers: 2 } });
    render(<SettingsEntry />);
    tapLogOut();
    await settle();
    expect(screen.getByText(LOG_OUT_COPY.bodyMany.replace("{n}", "2"))).toBeTruthy();
    expect(m.calls).toEqual([]);
    tapLogOutAnyway();
    await settle();
    expect(m.calls).toEqual(["signOut", "clear:u1", "replace:/"]);
  });

  it("stays signed in and clears nothing on Stay", async () => {
    m.prepareLogOut.mockResolvedValue({ unsent: { total: 3, answers: 2 } });
    render(<SettingsEntry />);
    tapLogOut();
    await settle();
    tapStay();
    await settle();
    expect(m.calls).toEqual([]);
    expect(screen.queryByRole("dialog")).toBeNull();
    tapLogOut();
    await settle();
    expect(m.prepareLogOut).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["only other events unsent", { total: 1, answers: 0 }],
    ["an unreadable outbox", "unknown"],
  ])("shows the sentence without a count for %s", async (_name, unsent) => {
    m.prepareLogOut.mockResolvedValue({ unsent });
    render(<SettingsEntry />);
    tapLogOut();
    await settle();
    expect(screen.getByText(LOG_OUT_COPY.bodyUnknown)).toBeTruthy();
    expect(m.calls).toEqual([]);
    tapLogOutAnyway();
    await settle();
    expect(m.calls).toEqual(["signOut", "clear:u1", "replace:/"]);
  });

  it("shows the connection message with no dialog when the server is unreachable", async () => {
    m.prepareLogOut.mockResolvedValue({ unsent: "unreachable" });
    render(<SettingsEntry />);
    tapLogOut();
    await settle();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(offlineMessage()?.textContent).toBe(LOG_OUT_COPY.offline);
    expect(m.calls).toEqual([]);
    tapLogOut();
    await settle();
    expect(m.prepareLogOut).toHaveBeenCalledTimes(2);
  });

  it("tells a failing server from an unreachable one: unsent answers open the dialog", async () => {
    m.prepareLogOut.mockResolvedValue({ unsent: { total: 2, answers: 1 } });
    render(<SettingsEntry />);
    tapLogOut();
    await settle();
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(offlineMessage()).toBeNull();
  });

  it("ignores a second tap on Log out while one is running", async () => {
    render(<SettingsEntry />);
    tapLogOut();
    tapLogOut();
    await settle();
    expect(m.prepareLogOut).toHaveBeenCalledTimes(1);
    expect(m.signOut).toHaveBeenCalledTimes(1);
  });

  it("signs out and clears once on a double click on Log out anyway", async () => {
    m.prepareLogOut.mockResolvedValue({ unsent: { total: 3, answers: 2 } });
    let finish: (value: unknown) => void = () => undefined;
    m.signOut.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    render(<SettingsEntry />);
    tapLogOut();
    await settle();
    tapLogOutAnyway();
    tapLogOutAnyway();
    await settle();
    finish(SIGN_OUT_OK);
    await settle();
    expect(m.signOut).toHaveBeenCalledTimes(1);
    expect(m.clearLocalData).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["a rejected sign-out", () => Promise.reject(new Error("offline"))],
    ["a sign-out error", () => Promise.resolve({ data: null, error: { status: 500 } })],
  ])("closes the dialog and lets Log out run again after %s", async (_name, answer) => {
    m.signOut.mockImplementation(answer);
    m.prepareLogOut.mockResolvedValue({ unsent: { total: 3, answers: 2 } });
    render(<SettingsEntry />);
    tapLogOut();
    await settle();
    tapLogOutAnyway();
    await settle();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(offlineMessage()?.textContent).toBe(LOG_OUT_COPY.offline);
    tapLogOut();
    await settle();
    expect(m.prepareLogOut).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["a rejected sign-out", () => Promise.reject(new Error("offline"))],
    ["a sign-out error", () => Promise.resolve({ data: null, error: { status: 500 } })],
  ])("lets Log out run again after %s with nothing unsent", async (_name, answer) => {
    m.signOut.mockImplementation(answer);
    render(<SettingsEntry />);
    tapLogOut();
    await settle();
    expect(offlineMessage()?.textContent).toBe(LOG_OUT_COPY.offline);
    tapLogOut();
    await settle();
    expect(m.prepareLogOut).toHaveBeenCalledTimes(2);
  });

  it("keeps the page where it is while a sign-out hangs", async () => {
    m.signOut.mockImplementation(never);
    render(<SettingsEntry />);
    tapLogOut();
    await advance(9000);
    expect(m.calls).toEqual([]);
  });
});
