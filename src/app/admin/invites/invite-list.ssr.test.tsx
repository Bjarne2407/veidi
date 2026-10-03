import dynamic from "next/dynamic";
import { describe, expect, it, vi } from "vitest";

// next/dynamic cannot be told apart from a plain import under vitest (its loader only
// resolves modules Next preloaded), so the test checks what the list asks of it.
vi.mock("next/dynamic", () => ({ default: vi.fn(() => () => null) }));

describe("InviteList", () => {
  it("loads its rows without server rendering", async () => {
    await import("./invite-list");
    expect(vi.mocked(dynamic)).toHaveBeenCalledTimes(1);
    expect(vi.mocked(dynamic).mock.calls[0]?.[1]).toEqual({ ssr: false });
  });
});
