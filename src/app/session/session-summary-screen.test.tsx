// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { SessionController } from "@/client/session-controller";
import { kannel } from "@/client/sound";
import { newSession } from "@/domain/planner";
import { emptyState } from "@/domain/reducer";

import type { Run } from "./run";
import { SessionSummaryScreen } from "./session-summary-screen";

vi.mock("@/client/sound", () => ({ kannel: { playChord: vi.fn() } }));

const IPHONE_SAFARI =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const IPHONE_CHROME =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/130.0 Mobile/15E148 Safari/604.1";
const SHEET = { name: "Put Veidi on your home screen" } as const;

const run: Run = {
  controller: {
    progress: emptyState,
    events: () => [],
    session: () => newSession(0, 10),
  } as unknown as SessionController,
  refresh: vi.fn(),
};

const setup = () =>
  render(<SessionSummaryScreen run={run} onDone={vi.fn()} onKeepGoing={vi.fn()} />);

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("install sheet on the session summary", () => {
  it("opens in iPhone Safari and never again after Not now", () => {
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue(IPHONE_SAFARI);
    setup();
    expect(screen.getByRole("dialog", SHEET)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Not now" }));
    expect(screen.queryByRole("dialog", SHEET)).toBeNull();
    cleanup();
    setup();
    expect(screen.queryByRole("dialog", SHEET)).toBeNull();
  });

  it("closes on Got it and stays closed afterwards", () => {
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue(IPHONE_SAFARI);
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Got it" }));
    expect(screen.queryByRole("dialog", SHEET)).toBeNull();
    cleanup();
    setup();
    expect(screen.queryByRole("dialog", SHEET)).toBeNull();
  });

  it("stays closed on other browsers and when the app is already installed", () => {
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue(IPHONE_CHROME);
    setup();
    expect(screen.queryByRole("dialog", SHEET)).toBeNull();
    cleanup();
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue(IPHONE_SAFARI);
    vi.stubGlobal("matchMedia", () => ({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    setup();
    expect(screen.queryByRole("dialog", SHEET)).toBeNull();
  });
});

describe("install sheet with blocked storage or an installed app", () => {
  it("still opens when storage throws, and closing it does not throw", () => {
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue(IPHONE_SAFARI);
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    setup();
    expect(screen.getByRole("dialog", SHEET)).toBeTruthy();
    expect(() => fireEvent.click(screen.getByRole("button", { name: "Not now" }))).not.toThrow();
    expect(screen.queryByRole("dialog", SHEET)).toBeNull();
  });

  it("stays closed when Safari reports the app as standalone", () => {
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue(IPHONE_SAFARI);
    Object.defineProperty(navigator, "standalone", { configurable: true, value: true });
    try {
      setup();
      expect(screen.queryByRole("dialog", SHEET)).toBeNull();
    } finally {
      Reflect.deleteProperty(navigator, "standalone");
    }
  });
});

describe("end chord without a bud rect", () => {
  it("plays once when the summary opens with nothing to fly", () => {
    setup();
    expect(kannel.playChord).toHaveBeenCalledTimes(1);
  });
});
