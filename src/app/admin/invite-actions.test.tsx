// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { InviteActions } from "./invite-actions";

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("InviteActions", () => {
  it("copies the invite link for this origin", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    render(<InviteActions code="abc_-123" revoked={false} />);
    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/invite/abc_-123`);
    });
  });

  it("logs a refused clipboard write instead of leaving it unhandled", async () => {
    const failure = new DOMException("denied", "NotAllowedError");
    const writeText = vi.fn().mockRejectedValue(failure);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(<InviteActions code="abc" revoked={false} />);
    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    await waitFor(() => {
      expect(log).toHaveBeenCalledWith(expect.stringContaining("clipboard refused"), failure);
    });
    log.mockRestore();
  });

  it("revokes through the route and refreshes the page", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({}));
    vi.stubGlobal("fetch", fetchMock);
    render(<InviteActions code="abc" revoked={false} />);
    fireEvent.click(screen.getByRole("button", { name: "Revoke" }));
    await waitFor(() => {
      expect(router.refresh).toHaveBeenCalled();
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/admin/invites/abc", { method: "DELETE" });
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
    render(<InviteActions code="abc" revoked={false} />);
    fireEvent.click(screen.getByRole("button", { name: "Revoke" }));
    await waitFor(() => {
      expect(router.push).toHaveBeenCalledWith("/save?mode=login");
    });
    expect(router.refresh).not.toHaveBeenCalled();
  });

  it("hides Revoke for a revoked invite", () => {
    render(<InviteActions code="abc" revoked />);
    expect(screen.queryByRole("button", { name: "Revoke" })).toBeNull();
    expect(screen.getByRole("button", { name: "Copy link" })).toBeTruthy();
  });
});
