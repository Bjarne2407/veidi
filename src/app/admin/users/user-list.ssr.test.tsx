import dynamic from "next/dynamic";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { ANNA, GUEST, NOW } from "./test-users";

// next/dynamic cannot be told apart from a plain import under vitest (its loader only
// resolves modules Next preloaded), so the test checks what the list asks of it.
vi.mock("next/dynamic", () => ({ default: vi.fn(() => () => null) }));

describe("UserList", () => {
  it("loads its rows without server rendering", async () => {
    await import("./user-list");
    expect(vi.mocked(dynamic)).toHaveBeenCalledTimes(1);
    expect(vi.mocked(dynamic).mock.calls[0]?.[1]).toEqual({ ssr: false });
  });

  it("puts the h1, the search field and the counts in the server HTML but no row", async () => {
    const { UserList } = await import("./user-list");
    const html = renderToString(<UserList users={[ANNA, GUEST]} now={NOW} />);
    expect(html).toContain("<h1");
    expect(html).toContain(">People</h1>");
    expect(html).toContain('placeholder="Search email or invite"');
    expect(html).toContain("All 2");
    expect(html).toContain("Guests 1");
    expect(html).not.toContain("anna@example.com");
    expect(html).not.toContain("<table");
  });
});
