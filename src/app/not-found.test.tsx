// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import NotFoundPage from "./not-found";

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

describe("not-found page", () => {
  it("says Seda lehte pole and links back to today", () => {
    render(<NotFoundPage />);
    expect(screen.getByRole("heading", { level: 1, name: "Seda lehte pole" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to today" }).getAttribute("href")).toBe("/");
  });
});
