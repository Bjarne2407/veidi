// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DEVICE_SETTINGS_KEY } from "@/client/device-settings";
import type * as LocalDataModule from "@/client/local-data";
import type * as SoundModule from "@/client/sound";
import type { ProgressState } from "@/contracts/progress";
import { addDaysKey, dayKey } from "@/domain/days";
import { emptyState } from "@/domain/reducer";

import { deviceOffsetMin, GATE_TITLE, isGateDue } from "../_learner/save-gate";
import {
  hookValue,
  progressOf,
  SAVED,
  sessionOf,
  SIGN_OUT_OK,
  tapLogOut,
} from "./settings-entry.fixtures";

// Hoisted, so the factories keep the same mocks across vi.resetModules().
const m = vi.hoisted(() => ({
  replace: vi.fn(),
  useSession: vi.fn(),
  signOut: vi.fn(),
  getSession: vi.fn(),
  clearLocalData: vi.fn(),
  prepareLogOut: vi.fn(),
  useProgress: vi.fn(),
  calls: [] as string[],
  locationReplace: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: m.replace, push: vi.fn() }) }));
vi.mock("@/client/env", () => ({ clientEnv: { NEXT_PUBLIC_COMMIT: "abcdef1234" } }));
vi.mock("@/client/auth-client", () => ({
  authClient: { useSession: m.useSession, signOut: m.signOut, getSession: m.getSession },
}));
vi.mock("@/client/local-data", async (importActual) => ({
  ...(await importActual<typeof LocalDataModule>()),
  clearLocalData: m.clearLocalData,
  prepareLogOut: m.prepareLogOut,
}));
vi.mock("@/client/use-progress", () => ({ useProgress: m.useProgress }));

let SettingsEntry: () => React.JSX.Element | null;
let sound: typeof SoundModule;

function signedIn(user: object | null) {
  m.useSession.mockReturnValue(hookValue(user));
}

const puts: unknown[] = [];

beforeEach(async () => {
  // A fresh module per test resets the once-per-module log out flag.
  vi.resetModules();
  ({ SettingsEntry } = await import("./settings-entry"));
  sound = await import("@/client/sound");
  localStorage.clear();
  m.replace.mockReset();
  m.calls.length = 0;
  puts.length = 0;
  m.useProgress.mockReturnValue(progressOf(emptyState()));
  m.signOut.mockReset().mockImplementation(() => {
    m.calls.push("signOut");
    return Promise.resolve(SIGN_OUT_OK);
  });
  m.getSession.mockReset();
  m.clearLocalData.mockReset().mockImplementation((id: string) => {
    m.calls.push(`clear:${id}`);
    return Promise.resolve({
      rowsCleared: true,
      settingsCleared: true,
      deleted: Promise.resolve("success"),
      deleteDone: Promise.resolve("success"),
    });
  });
  m.prepareLogOut.mockReset().mockResolvedValue({ unsent: { total: 0, answers: 0 } });
  m.locationReplace.mockReset().mockImplementation((url: string) => {
    m.calls.push(`replace:${url}`);
  });
  vi.stubGlobal("location", { replace: m.locationReplace });
  vi.stubGlobal(
    "fetch",
    vi.fn((_url: string, init?: RequestInit) => {
      if (init?.method === "PUT" && typeof init.body === "string") puts.push(JSON.parse(init.body));
      return Promise.resolve(Response.json({ minutes: 10, retention: 0.9 }));
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.documentElement.removeAttribute("data-theme");
});

describe("settings route", () => {
  it("shows the skeleton after 300 ms while the session is pending", () => {
    vi.useFakeTimers();
    m.useSession.mockReturnValue({ data: null, isPending: true });
    render(<SettingsEntry />);
    expect(screen.queryByRole("status", { name: "Loading" })).toBeNull();
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(screen.getByRole("status", { name: "Loading" })).toBeTruthy();
  });

  it("saves the Sounds switch on this device and applies it", () => {
    const setEnabled = vi.spyOn(sound, "setSoundEnabled");
    signedIn({ isAnonymous: false, email: "alex@example.com" });
    render(<SettingsEntry />);
    fireEvent.click(screen.getByRole("switch", { name: /Sounds/ }));
    const saved = JSON.parse(localStorage.getItem(DEVICE_SETTINGS_KEY) ?? "{}") as {
      sounds: boolean;
    };
    expect(saved.sounds).toBe(false);
    expect(setEnabled).toHaveBeenLastCalledWith(false);
  });

  it("puts the chosen theme on the page", () => {
    signedIn({ isAnonymous: false, email: "alex@example.com" });
    render(<SettingsEntry />);
    fireEvent.click(screen.getByRole("radio", { name: /Dark/ }));
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
  });

  it("saves a changed session length", async () => {
    signedIn({ isAnonymous: false, email: "alex@example.com" });
    render(<SettingsEntry />);
    await waitFor(() => {
      expect(fetch).toHaveBeenCalled();
    });
    fireEvent.click(screen.getByRole("radio", { name: /15/ }));
    await waitFor(() => {
      expect(puts).toEqual([{ minutes: 15, retention: 0.9 }]);
    });
  });

  it("shows the email of a saved account and logs out to the start", async () => {
    signedIn(SAVED);
    render(<SettingsEntry />);
    expect(screen.getByText("alex@example.com")).toBeTruthy();
    tapLogOut();
    await waitFor(() => {
      expect(m.calls).toEqual(["signOut", "clear:u1", "replace:/"]);
    });
    expect(m.replace).not.toHaveBeenCalled();
  });

  it("offers a guest the save link instead", () => {
    signedIn({ isAnonymous: true, email: "guest@x.y" });
    render(<SettingsEntry />);
    expect(screen.getByRole("link", { name: /Save your progress/ }).getAttribute("href")).toBe(
      "/save",
    );
  });

  it("lets a day-two guest reach settings and download their data", () => {
    // Progress whose first event was yesterday: home, session and progress gate this guest (A4).
    const now = Date.now();
    const offset = deviceOffsetMin(now);
    const yesterday = addDaysKey(dayKey(now, offset), -1);
    const dayTwo: ProgressState = {
      ...emptyState(),
      days: { [yesterday]: { practiceMs: 0, reviews: 1, correct: 1, fresh: 0 } },
    };
    expect(isGateDue(dayTwo, now, offset)).toBe(true);

    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    m.useProgress.mockReturnValue(progressOf(dayTwo));
    signedIn({ isAnonymous: true, email: "guest@x.y" });
    render(<SettingsEntry />);
    expect(screen.queryByText(GATE_TITLE)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Download my data/ }));
    expect(click).toHaveBeenCalledTimes(1);
    const link = click.mock.contexts[0] as HTMLAnchorElement;
    expect(link.getAttribute("href")).toBe("/api/export");

    fireEvent.click(screen.getByRole("button", { name: /Delete my account/ }));
    expect(screen.getByText("Delete your account?")).toBeTruthy();
  });

  it("clears the signed-in user's device data after the delete dialog is confirmed", async () => {
    signedIn(SAVED);
    m.getSession.mockResolvedValue(sessionOf("u1"));
    vi.stubGlobal(
      "fetch",
      vi.fn((_url: string, init?: RequestInit) =>
        Promise.resolve(
          init?.method === "DELETE"
            ? Response.json({ isDeleted: true })
            : Response.json({ minutes: 10, retention: 0.9 }),
        ),
      ),
    );
    render(<SettingsEntry />);
    fireEvent.click(screen.getByRole("button", { name: /Delete my account/ }));
    fireEvent.click(screen.getAllByRole("button", { name: /Delete my account/ }).at(-1)!);
    await waitFor(() => {
      expect(m.calls).toEqual(["clear:u1", "replace:/"]);
    });
    expect(m.clearLocalData).toHaveBeenCalledWith("u1");
  });

  it("goes home when nobody is signed in", () => {
    signedIn(null);
    render(<SettingsEntry />);
    expect(m.replace).toHaveBeenCalledWith("/");
  });
});
