// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { StartScreen } from "./start-screen";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  anonymous: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push, replace: mocks.replace }),
}));
vi.mock("@/client/auth-client", () => ({ authClient: { signIn: { anonymous: mocks.anonymous } } }));

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  mocks.anonymous.mockResolvedValue({ error: null });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("StartScreen", () => {
  it("makes a guest and opens lesson 1 when Start is pressed", async () => {
    render(<StartScreen />);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    await waitFor(() => {
      expect(mocks.push).toHaveBeenCalledWith("/session?kind=lesson");
    });
    expect(mocks.anonymous).toHaveBeenCalledTimes(1);
  });

  it("makes a guest and opens the unit 1 test-out intro from the test-out link", async () => {
    render(<StartScreen />);
    fireEvent.click(screen.getByRole("button", { name: "Test out of unit 1" }));
    await waitFor(() => {
      expect(mocks.push).toHaveBeenCalledWith("/session?kind=test&unit=1&mode=out&intro=1");
    });
    expect(mocks.anonymous).toHaveBeenCalledTimes(1);
  });

  it("shows the same error and stays put when the guest cannot be made from the link", async () => {
    mocks.anonymous.mockResolvedValue({ error: { code: "other" } });
    render(<StartScreen />);
    fireEvent.click(screen.getByRole("button", { name: "Test out of unit 1" }));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(mocks.push).not.toHaveBeenCalled();
  });
});
