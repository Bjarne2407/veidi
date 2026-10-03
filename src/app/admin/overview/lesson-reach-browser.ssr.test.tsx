import dynamic from "next/dynamic";
import { describe, expect, it, vi } from "vitest";

// next/dynamic cannot be told apart from a plain import under vitest, so the test checks
// what the wrapper asks of it.
vi.mock("next/dynamic", () => ({ default: vi.fn(() => () => null) }));

describe("LessonReachBrowser", () => {
  it("loads the bars without server rendering and shows a placeholder meanwhile", async () => {
    await import("./lesson-reach-browser");
    expect(vi.mocked(dynamic)).toHaveBeenCalledTimes(1);
    const options = vi.mocked(dynamic).mock.calls[0]?.[1];
    expect(options).toMatchObject({ ssr: false });
    expect(options).toHaveProperty("loading", expect.any(Function));
  });
});
