// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { InviteActions } from "./invite-actions";

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.clearAllMocks();
});

function setup(props: Partial<Parameters<typeof InviteActions>[0]> = {}) {
  const onTogglePeople = vi.fn();
  render(
    <InviteActions
      code="abc"
      revoked={false}
      peopleId="people-abc"
      peopleOpen={false}
      onTogglePeople={onTogglePeople}
      {...props}
    />,
  );
  return { onTogglePeople };
}

describe("InviteActions", () => {
  it("copies the invite link for this origin and reads Copied for two seconds", async () => {
    vi.useFakeTimers();
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    setup({ code: "abc_-123" });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
      await Promise.resolve();
    });
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/invite/abc_-123`);
    expect(screen.getByRole("button", { name: "Copied" })).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(1999);
    });
    expect(screen.getByRole("button", { name: "Copied" })).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.getByRole("button", { name: "Copy link" })).toBeTruthy();
  });

  it("reads Copy failed for two seconds and logs when the clipboard refuses", async () => {
    vi.useFakeTimers();
    const failure = new DOMException("denied", "NotAllowedError");
    vi.stubGlobal("navigator", { clipboard: { writeText: vi.fn().mockRejectedValue(failure) } });
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    setup();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
      await Promise.resolve();
    });
    expect(log).toHaveBeenCalledWith(expect.stringContaining("clipboard refused"), failure);
    expect(screen.getByRole("button", { name: "Copy failed" })).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(screen.getByRole("button", { name: "Copy link" })).toBeTruthy();
    log.mockRestore();
  });

  it("does not update after unmount while the copy timer runs", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("navigator", { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } });
    setup();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
      await Promise.resolve();
    });
    cleanup();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("revokes through the route and refreshes the page", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({}));
    vi.stubGlobal("fetch", fetchMock);
    setup();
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
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Revoke" }));
    await waitFor(() => {
      expect(router.push).toHaveBeenCalledWith("/save?mode=login");
    });
    expect(router.refresh).not.toHaveBeenCalled();
  });

  it("offers only Show people for a revoked invite", () => {
    setup({ revoked: true });
    expect(screen.queryByRole("button", { name: "Revoke" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Copy link" })).toBeNull();
    expect(screen.getByRole("button", { name: "Show people" })).toBeTruthy();
  });

  it("wires Show people and Hide people to the row it controls", () => {
    const { onTogglePeople } = setup();
    const show = screen.getByRole("button", { name: "Show people" });
    expect(show.getAttribute("aria-expanded")).toBe("false");
    expect(show.getAttribute("aria-controls")).toBe("people-abc");
    fireEvent.click(show);
    expect(onTogglePeople).toHaveBeenCalledTimes(1);
    cleanup();
    setup({ peopleOpen: true });
    expect(screen.getByRole("button", { name: "Hide people" }).getAttribute("aria-expanded")).toBe(
      "true",
    );
  });

  it("gives every action a 44px hit area", () => {
    setup();
    for (const name of ["Copy link", "Revoke", "Show people"]) {
      const cls = screen.getByRole("button", { name }).className;
      expect(cls).toContain("relative");
      expect(cls).toContain("before:-inset-y-3");
      expect(cls).toContain("before:-inset-x-2");
      expect(cls).toContain("text-ink");
      expect(cls).toContain("underline");
    }
  });
});
