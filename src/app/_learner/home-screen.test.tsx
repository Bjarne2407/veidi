// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { UseProgress } from "@/client/use-progress";
import { emptyState } from "@/domain/reducer";

import { HomeScreen } from "./home-screen";
import { resetLastChosenMinutes } from "./use-minutes";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const progress = { state: emptyState(), isLoaded: true } as UseProgress;

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.resolve(Response.json({ minutes: 15, retention: 0.9 }))),
  );
});

afterEach(() => {
  cleanup();
  resetLastChosenMinutes();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("HomeScreen", () => {
  it("shows the saved minutes and starts a session on Start", async () => {
    render(<HomeScreen progress={progress} />);
    await waitFor(() => {
      expect(screen.getByRole("radio", { name: "15 minutes" }).getAttribute("aria-checked")).toBe(
        "true",
      );
    });
    fireEvent.click(screen.getByRole("button", { name: /start/i }));
    expect(push).toHaveBeenCalledWith("/session");
  });

  it("saves a new choice through the settings API", async () => {
    render(<HomeScreen progress={progress} />);
    await waitFor(() => {
      expect(screen.getByRole("radio", { name: "15 minutes" }).getAttribute("aria-checked")).toBe(
        "true",
      );
    });
    fireEvent.click(screen.getByRole("radio", { name: "5 minutes" }));
    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith(
        "/api/settings",
        expect.objectContaining({ method: "PUT" }),
      );
    });
  });
});
