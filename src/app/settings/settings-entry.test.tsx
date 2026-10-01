// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/client/auth-client";
import { DEVICE_SETTINGS_KEY } from "@/client/device-settings";
import * as sound from "@/client/sound";
import { type UseProgress, useProgress } from "@/client/use-progress";
import type { ProgressState } from "@/contracts/progress";
import { addDaysKey, dayKey } from "@/domain/days";
import { emptyState } from "@/domain/reducer";

import { deviceOffsetMin, GATE_TITLE, isGateDue } from "../_learner/save-gate";
import { SettingsEntry } from "./settings-entry";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace, push: vi.fn() }) }));
vi.mock("@/client/env", () => ({ clientEnv: { NEXT_PUBLIC_COMMIT: "abcdef1234" } }));
vi.mock("@/client/auth-client", () => ({
  authClient: { useSession: vi.fn(), signOut: vi.fn() },
}));

vi.mock("@/client/use-progress", () => ({ useProgress: vi.fn() }));

const useSession = vi.mocked(authClient.useSession);

function signedIn(user: object | null) {
  useSession.mockReturnValue({
    data: user && { user: { id: "u1", ...user } },
    isPending: false,
  } as unknown as ReturnType<typeof authClient.useSession>);
}

function progressOf(state: ProgressState): UseProgress {
  return {
    state,
    isLoaded: true,
    isServerLoaded: true,
    status: { state: "idle", pending: 0 },
    record: vi.fn(),
  };
}

const puts: unknown[] = [];

beforeEach(() => {
  localStorage.clear();
  replace.mockReset();
  puts.length = 0;
  vi.mocked(useProgress).mockReturnValue(progressOf(emptyState()));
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
    useSession.mockReturnValue({ data: null, isPending: true } as unknown as ReturnType<
      typeof authClient.useSession
    >);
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
    vi.mocked(authClient.signOut).mockResolvedValue({});
    signedIn({ isAnonymous: false, email: "alex@example.com" });
    render(<SettingsEntry />);
    expect(screen.getByText("alex@example.com")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Log out/ }));
    await waitFor(() => {
      expect(replace).toHaveBeenCalledWith("/");
    });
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
    vi.mocked(useProgress).mockReturnValue(progressOf(dayTwo));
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

  it("goes home when nobody is signed in", () => {
    signedIn(null);
    render(<SettingsEntry />);
    expect(replace).toHaveBeenCalledWith("/");
  });
});
