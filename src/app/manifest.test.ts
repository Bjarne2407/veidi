import { existsSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import manifest from "./manifest";

describe("web app manifest", () => {
  const m = manifest();
  const icons = m.icons ?? [];

  it("has 192 and 512 icons plus a maskable 512", () => {
    expect(icons.some((i) => i.sizes === "192x192" && i.purpose === "any")).toBe(true);
    expect(icons.some((i) => i.sizes === "512x512" && i.purpose === "any")).toBe(true);
    expect(icons.some((i) => i.sizes === "512x512" && i.purpose === "maskable")).toBe(true);
  });

  it("points every icon at a file under public/", () => {
    for (const icon of icons) {
      expect(existsSync(path.join(process.cwd(), "public", icon.src))).toBe(true);
    }
  });

  it("installs as a standalone app starting at /", () => {
    expect(m.display).toBe("standalone");
    expect(m.start_url).toBe("/");
  });
});
