import { existsSync } from "node:fs";
import path from "node:path";

import { describe, expect, it, vi } from "vitest";

import { metadata } from "./layout";

vi.mock("@/components/ui/font", () => ({ schibsted: { variable: "" } }));

describe("link preview metadata", () => {
  it("has Open Graph title, description and a 1200x630 image", () => {
    expect(metadata.openGraph?.title).toBe("Veidi: a little Estonian, every day");
    expect(metadata.openGraph?.description).toBe(metadata.description);
    expect(metadata.openGraph?.images).toEqual([
      expect.objectContaining({ url: "/og.png", width: 1200, height: 630 }),
    ]);
  });

  it("uses the large summary card on Twitter", () => {
    expect(metadata.twitter).toMatchObject({ card: "summary_large_image", images: ["/og.png"] });
  });

  it("ships the static image", () => {
    expect(existsSync(path.join(process.cwd(), "public/og.png"))).toBe(true);
  });
});
