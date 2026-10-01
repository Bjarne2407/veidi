// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { UserActions } from "./user-actions";

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("UserActions", () => {
  it("bans through the route and refreshes the page", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({}));
    vi.stubGlobal("fetch", fetchMock);
    render(<UserActions id="u-1" name="Anna" isBanned={false} />);
    fireEvent.click(screen.getByRole("button", { name: "Ban" }));
    await waitFor(() => {
      expect(router.refresh).toHaveBeenCalled();
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/admin/users/u-1", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isBanned: true }),
    });
  });

  it("unbans a banned user", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({}));
    vi.stubGlobal("fetch", fetchMock);
    render(<UserActions id="u-1" name="Anna" isBanned />);
    fireEvent.click(screen.getByRole("button", { name: "Unban" }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalled();
    });
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({
      body: JSON.stringify({ isBanned: false }),
    });
  });

  it("asks before deleting and sends nothing on Cancel", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({}));
    vi.stubGlobal("fetch", fetchMock);
    render(<UserActions id="u-1" name="Anna" isBanned={false} />);
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Delete Anna?")).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("lets a long email in the confirm title wrap", async () => {
    render(<UserActions id="u-1" name="maria.tamm.long.address@example.com" isBanned={false} />);
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("dialog");
    const title = within(dialog).getByText("Delete maria.tamm.long.address@example.com?");
    expect(title.className).toContain("break-words");
  });

  it("deletes through the route after the confirm and refreshes the page", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({}));
    vi.stubGlobal("fetch", fetchMock);
    render(<UserActions id="u-1" name="Anna" isBanned={false} />);
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));
    await waitFor(() => {
      expect(router.refresh).toHaveBeenCalled();
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/admin/users/u-1", { method: "DELETE" });
  });

  it("goes to log in instead of refreshing after a stale sign-in", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          Response.json(
            { error: "unauthorized" },
            { status: 401, headers: { "X-Admin-Reason": "stale_sign_in" } },
          ),
        ),
    );
    render(<UserActions id="u-1" name="Anna" isBanned={false} />);
    fireEvent.click(screen.getByRole("button", { name: "Ban" }));
    await waitFor(() => {
      expect(router.push).toHaveBeenCalledWith("/save?mode=login");
    });
    expect(router.refresh).not.toHaveBeenCalled();
  });
});
