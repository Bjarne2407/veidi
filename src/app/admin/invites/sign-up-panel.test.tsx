// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SignUpPanel } from "./sign-up-panel";

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("SignUpPanel", () => {
  it("shows the plan 45 switch and its explanation under the panel title", () => {
    render(<SignUpPanel mode="invite" className="lg:col-span-4" />);
    expect(screen.getByRole("heading", { level: 2, name: "Anyone can sign up" })).toBeTruthy();
    expect(screen.getByRole("switch", { name: "Anyone can sign up" })).toBeTruthy();
    expect(screen.getByText("Invite only")).toBeTruthy();
    expect(
      screen.getByText(
        "Off: only people with an invite link can start. Turning it on asks you to confirm.",
      ),
    ).toBeTruthy();
  });

  it("puts the switch on the title line and the sentence below it", () => {
    render(<SignUpPanel mode="invite" className="lg:col-span-4" />);
    const header = screen.getByRole("heading", { level: 2 }).closest("header")!;
    expect(within(header).getByRole("switch", { name: "Anyone can sign up" })).toBeTruthy();
    expect(within(header).queryByText(/Off: only people/)).toBeNull();
    expect(screen.getByText(/Off: only people/)).toBeTruthy();
  });

  it("asks to confirm before turning sign-up on", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    render(<SignUpPanel mode="invite" className="lg:col-span-4" />);
    fireEvent.click(screen.getByRole("switch", { name: "Anyone can sign up" }));
    expect(await screen.findByText("Let anyone sign up?")).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});
