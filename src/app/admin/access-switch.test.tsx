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

const NAME = "Anyone can sign up";

describe("AccessSwitch", () => {
  it("asks first when turned on and sends nothing", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    render(<AccessSwitch mode="invite" />);
    const toggle = screen.getByRole("switch", { name: NAME });
    expect(toggle.getAttribute("aria-checked")).toBe("false");
    expect(screen.getByText("Invite only")).toBeTruthy();
    fireEvent.click(toggle);
    expect(await screen.findByText("Let anyone sign up?")).toBeTruthy();
    expect(
      screen.getByText("Everyone with the address can start, without an invite link."),
    ).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends nothing and closes the question on Cancel", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    render(<AccessSwitch mode="invite" />);
    fireEvent.click(screen.getByRole("switch", { name: NAME }));
    fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    await waitFor(() => {
      expect(screen.queryByText("Let anyone sign up?")).toBeNull();
    });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(router.refresh).not.toHaveBeenCalled();
  });

  it("sends public on Turn on", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ signupMode: "public" }));
    vi.stubGlobal("fetch", fetchMock);
    render(<AccessSwitch mode="invite" />);
    fireEvent.click(screen.getByRole("switch", { name: NAME }));
    fireEvent.click(await screen.findByRole("button", { name: "Turn on" }));
    await waitFor(() => {
      expect(router.refresh).toHaveBeenCalled();
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/admin/access", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: '{"signupMode":"public"}',
    });
  });

  it("turns off at once without asking", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ signupMode: "invite" }));
    vi.stubGlobal("fetch", fetchMock);
    render(<AccessSwitch mode="public" />);
    expect(screen.getByText("Public")).toBeTruthy();
    fireEvent.click(screen.getByRole("switch", { name: NAME }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalled();
    });
    expect(vi.mocked(fetchMock).mock.calls[0]?.[1]).toMatchObject({
      body: '{"signupMode":"invite"}',
    });
    expect(screen.queryByText("Let anyone sign up?")).toBeNull();
  });
});
