import { afterEach, describe, expect, it, vi } from "vitest";

import KitPage, { metadata } from "./page";

const env = vi.hoisted(() => ({ DEPLOY_ENV: "local" }));
vi.mock("next/server", () => ({ connection: () => Promise.resolve() }));
vi.mock("@/server/env", () => ({ env }));

afterEach(() => {
  env.DEPLOY_ENV = "local";
});

describe("dev kit page", () => {
  it("is not found in production", async () => {
    env.DEPLOY_ENV = "production";
    await expect(KitPage()).rejects.toMatchObject({ digest: "NEXT_HTTP_ERROR_FALLBACK;404" });
  });

  it("renders outside production", async () => {
    await expect(KitPage()).resolves.toBeTruthy();
  });

  it("asks search engines to stay away", () => {
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });
});
