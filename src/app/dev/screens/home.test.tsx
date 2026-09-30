// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { HomeScreens } from "./home";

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

const SECTIONS = [
  "First visit",
  "Home",
  "Session summary",
  "Summary flight",
  "Progress",
  "Progress, streak broken",
  "Progress, day one",
  "Settings",
  "Loading",
  "Not found",
  "Install sheet",
];

describe("home dev screens", () => {
  it("renders every plan 13 screen in its own labelled section", () => {
    render(<HomeScreens />);
    for (const label of SECTIONS) {
      expect(screen.getByRole("region", { name: label })).toBeTruthy();
    }
  });
});
