// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { UseProgress } from "@/client/use-progress";
import { emptyState } from "@/domain/reducer";

import { CONTENT } from "./content";
import { HomeScreen } from "./home-screen";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const progress = { state: emptyState(), isLoaded: true } as UseProgress;
const firstLesson = CONTENT.units[0]?.lessons[0];

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("HomeScreen", () => {
  it("offers a new learner the first lesson and starts it as a lesson session", () => {
    render(<HomeScreen progress={progress} />);
    expect(screen.queryByRole("radiogroup")).toBeNull();
    expect(screen.queryByRole("button", { name: /^Review/ })).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: `New lesson: ${firstLesson?.title ?? ""}` }),
    );
    expect(push).toHaveBeenCalledExactlyOnceWith("/session?kind=lesson");
  });
});
