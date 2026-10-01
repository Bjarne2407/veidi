import dynamic from "next/dynamic";
import { describe, expect, it, vi } from "vitest";

// next/dynamic cannot be told apart from a plain import under vitest (its loader only
// resolves modules Next preloaded), so the test checks what the chart asks of it.
vi.mock("next/dynamic", () => ({ default: vi.fn(() => () => null) }));

describe("ActiveUsersChart", () => {
  it("loads the chart without server rendering and shows a placeholder meanwhile", async () => {
    await import("./active-users-chart");
    expect(vi.mocked(dynamic)).toHaveBeenCalledTimes(1);
    const options = vi.mocked(dynamic).mock.calls[0]?.[1];
    expect(options).toMatchObject({ ssr: false });
    expect(options).toHaveProperty("loading", expect.any(Function));
  });
});
