// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { deleteAccount } from "./auth-actions";
import { useDeleteAccount } from "./use-delete-account";

vi.mock("./auth-actions", () => ({ deleteAccount: vi.fn() }));

const replace = vi.fn();

beforeEach(() => {
  replace.mockReset();
  vi.stubGlobal("location", { replace });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useDeleteAccount", () => {
  it("starts closed and opens on request", () => {
    const { result } = renderHook(() => useDeleteAccount());
    expect(result.current.open).toBe(false);
    act(() => {
      result.current.setOpen(true);
    });
    expect(result.current.open).toBe(true);
  });

  it("replaces the page with / after the account is deleted", async () => {
    vi.mocked(deleteAccount).mockResolvedValue(true);
    const { result } = renderHook(() => useDeleteAccount());
    await expect(result.current.onConfirm()).resolves.toBe(true);
    expect(replace).toHaveBeenCalledWith("/");
  });

  it("stays on the page when deleting fails", async () => {
    vi.mocked(deleteAccount).mockResolvedValue(false);
    const { result } = renderHook(() => useDeleteAccount());
    await expect(result.current.onConfirm()).resolves.toBe(false);
    expect(replace).not.toHaveBeenCalled();
  });
});
