// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ResolveButton } from "./resolve-button";

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("ResolveButton", () => {
  it("marks the report resolved through the route and refreshes the page", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({}));
    vi.stubGlobal("fetch", fetchMock);
    render(<ResolveButton id="r-1" />);
    fireEvent.click(screen.getByRole("button", { name: "Mark resolved" }));
    await waitFor(() => {
      expect(router.refresh).toHaveBeenCalled();
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/admin/reports/r-1", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isResolved: true }),
    });
  });

  it("does not refresh when the route fails", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({}, { status: 500 }));
    vi.stubGlobal("fetch", fetchMock);
    render(<ResolveButton id="r-1" />);
    fireEvent.click(screen.getByRole("button", { name: "Mark resolved" }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalled();
    });
    expect(router.refresh).not.toHaveBeenCalled();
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
    render(<ResolveButton id="r-1" />);
    fireEvent.click(screen.getByRole("button", { name: "Mark resolved" }));
    await waitFor(() => {
      expect(router.push).toHaveBeenCalledWith("/save?mode=login");
    });
    expect(router.refresh).not.toHaveBeenCalled();
  });
});
