// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AccessSwitch } from "./access-switch";

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("AccessSwitch", () => {
  it("shows invite only as off and switches to public through the route", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ signupMode: "public" }));
    vi.stubGlobal("fetch", fetchMock);
    render(<AccessSwitch mode="invite" />);
    const toggle = screen.getByRole("switch", { name: "Public" });
    expect(toggle.getAttribute("aria-checked")).toBe("false");
    expect(screen.getByText("Invite only")).toBeTruthy();
    fireEvent.click(toggle);
    await waitFor(() => {
      expect(router.refresh).toHaveBeenCalled();
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/admin/access", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: '{"signupMode":"public"}',
    });
  });

  it("switches public back to invite only", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ signupMode: "invite" }));
    vi.stubGlobal("fetch", fetchMock);
    render(<AccessSwitch mode="public" />);
    fireEvent.click(screen.getByRole("switch", { name: "Public" }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalled();
    });
    expect(vi.mocked(fetchMock).mock.calls[0]?.[1]).toMatchObject({
      body: '{"signupMode":"invite"}',
    });
  });
});
