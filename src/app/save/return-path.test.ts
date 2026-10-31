import { describe, expect, it } from "vitest";

import { returnPath } from "./return-path";

describe("returnPath", () => {
  it("returns the admin page for the known value admin", () => {
    expect(returnPath("admin")).toBe("/admin");
  });

  it.each([
    ["a missing value", undefined],
    ["an empty string", ""],
    ["a path with a slash", "/admin"],
    ["a protocol-relative URL", "//evil.com"],
    ["an absolute URL", "https://evil.com"],
    ["an array, even with admin first", ["admin", "x"]],
    ["a different case", "ADMIN"],
    ["an inherited property name", "constructor"],
    ["the prototype key", "__proto__"],
  ])("falls back to the home page for %s", (_name, value) => {
    expect(returnPath(value)).toBe("/");
  });
});
