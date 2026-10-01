// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { NotFound } from "./not-found";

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

describe("NotFound", () => {
  it("shows the headline, the explanation and a link home", () => {
    render(<NotFound homeHref="/today" />);
    expect(screen.getByRole("heading", { name: "Seda lehte pole" })).toBeTruthy();
    expect(screen.getByText(/this page doesn't exist/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to today" }).getAttribute("href")).toBe("/today");
  });

  it("sits the floe 4px below the penguin feet, with the flex gap", () => {
    const { container } = render(<NotFound homeHref="/today" />);
    expect(container.querySelector("div.rounded-\\[50\\%\\]")?.className).toContain("-mt-1 ");
  });
});
