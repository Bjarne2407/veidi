// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { UseProgress } from "@/client/use-progress";
import { PENGUIN_WORDS } from "@/components/kit/penguin-words";
import { emptyState } from "@/domain/reducer";

import { CONTENT } from "./content";
import { HomeScreen } from "./home-screen";
import { StartScreen } from "./start-screen";

const sound = vi.hoisted(() => ({ unlock: vi.fn(), playTap: vi.fn(), playFlowerDrop: vi.fn() }));
vi.mock("@/client/sound", () => ({ kannel: sound }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock("@/client/auth-client", () => ({ authClient: { signIn: { anonymous: vi.fn() } } }));

function mockMotion(reduce: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: reduce && query.includes("prefers-reduced-motion"),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date", "performance"] });
  vi.stubGlobal("requestAnimationFrame", () => 1);
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.resolve(Response.json({ minutes: 10, retention: 0.9 }))),
  );
  mockMotion(false);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const bubble = () => screen.getAllByRole("status").find((s) => s.textContent)?.textContent;
const tap = () => fireEvent.click(screen.getByRole("button", { name: "Penguin" }));
const first = PENGUIN_WORDS[0]!;

const started = (): UseProgress => {
  const lesson = CONTENT.units[0]!.lessons[0]!;
  return {
    state: { ...emptyState(), lessons: { [lesson.id]: "2026-09-29" } },
    isLoaded: true,
  } as UseProgress;
};

describe("first visit penguin", () => {
  it("says the first mockup word and plays the tap note when tapped", () => {
    render(<StartScreen />);
    tap();
    expect(bubble()).toBe(`${first.et}${first.en}`);
    expect(sound.unlock).toHaveBeenCalled();
    expect(sound.playTap).toHaveBeenCalledTimes(1);
  });

  it("says Oih! and plays the falling notes on five quick taps", () => {
    render(<StartScreen />);
    for (let i = 0; i < 5; i++) tap();
    expect(bubble()).toBe("Oih!Oops!");
    expect(sound.playFlowerDrop).toHaveBeenCalledTimes(1);
  });

  it("keeps the flower and plays no falling notes under reduced motion", () => {
    mockMotion(true);
    render(<StartScreen />);
    for (let i = 0; i < 5; i++) tap();
    expect(sound.playFlowerDrop).not.toHaveBeenCalled();
    expect(document.querySelector(".pg-drop")).toBeNull();
    expect(bubble()).toBeTruthy();
  });
});

describe("home penguin", () => {
  it("says a phrase from a started lesson", () => {
    render(<HomeScreen progress={started()} />);
    tap();
    const lesson = CONTENT.units[0]!.lessons[0]!;
    const said = lesson.items.map((i) => `${i.et}${i.en}`);
    expect(said).toContain(bubble());
    expect(sound.playTap).toHaveBeenCalledTimes(1);
  });

  it("falls back to the mockup words when nothing is started", () => {
    render(<HomeScreen progress={{ state: emptyState(), isLoaded: true } as UseProgress} />);
    tap();
    expect(bubble()).toBe(`${first.et}${first.en}`);
  });

  it("drops the flower with the falling notes on five quick taps", () => {
    render(<HomeScreen progress={started()} />);
    for (let i = 0; i < 5; i++) {
      tap();
      act(() => {
        vi.advanceTimersByTime(100);
      });
    }
    expect(bubble()).toBe("Oih!Oops!");
    expect(sound.playFlowerDrop).toHaveBeenCalledTimes(1);
  });
});
