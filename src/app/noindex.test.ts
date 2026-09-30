import { describe, expect, it, vi } from "vitest";

import { metadata } from "./layout";
import robots from "./robots";

vi.mock("@/components/ui/font", () => ({ schibsted: { variable: "" } }));

describe("noindex while invite-only", () => {
  it("disallows crawling for every user agent", () => {
    expect(robots().rules).toEqual({ userAgent: "*", disallow: "/" });
  });

  it("sets noindex and nofollow in the root metadata", () => {
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });
});
