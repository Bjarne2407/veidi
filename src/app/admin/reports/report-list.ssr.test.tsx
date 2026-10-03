import dynamic from "next/dynamic";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { groupsOf, report } from "./test-reports";

// next/dynamic cannot be told apart from a plain import under vitest (its loader only
// resolves modules Next preloaded), so the test checks what the list asks of it.
vi.mock("next/dynamic", () => ({ default: vi.fn(() => () => null) }));

describe("ReportList", () => {
  it("loads its groups without server rendering", async () => {
    await import("./report-list");
    expect(vi.mocked(dynamic)).toHaveBeenCalledTimes(1);
    expect(vi.mocked(dynamic).mock.calls[0]?.[1]).toEqual({ ssr: false });
  });

  it("puts the h1 and the tabs with their counts in the server HTML but no group", async () => {
    const { ReportList } = await import("./report-list");
    const html = renderToString(<ReportList groups={groupsOf([report()])} />);
    expect(html).toContain(">Reports</h1>");
    expect(html).toContain("Open 1");
    expect(html).toContain("Resolved 0");
    expect(html).toContain(">All<");
    expect(html).not.toContain("Kas sa räägid");
  });
});
