// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { returningLearner } from "./__fixtures__/progress-fixtures";
import { StreakPanel } from "./streak-panel";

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
});

describe("StreakPanel longest run", () => {
  it("says 1 day, not 1 days, when the longest run is a single day", () => {
    render(<StreakPanel streak={{ ...returningLearner.streak, longest: 1 }} />);
    expect(screen.getByText("Longest so far: 1 day")).toBeTruthy();
    expect(screen.queryByText("Longest so far: 1 days")).toBeNull();
  });

  it("says N days when the longest run is more than one day", () => {
    render(<StreakPanel streak={{ ...returningLearner.streak, longest: 2 }} />);
    expect(screen.getByText("Longest so far: 2 days")).toBeTruthy();
  });
});
