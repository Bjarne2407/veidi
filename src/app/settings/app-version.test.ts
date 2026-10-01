import { readFileSync } from "node:fs";

import { describe, expect, it, vi } from "vitest";

import { appVersion } from "./app-version";

// The build commit is set in CI (NEXT_PUBLIC_COMMIT), so pin it here.
vi.mock("@/client/env", () => ({ clientEnv: { NEXT_PUBLIC_COMMIT: "test-commit" } }));

describe("appVersion", () => {
  it("shows the version and the first seven characters of the commit", () => {
    expect(appVersion()).toBe("0.1.0 (test-co)");
  });

  it("matches the version in package.json", () => {
    const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
    expect(appVersion().startsWith(`${pkg.version} (`)).toBe(true);
  });
});
