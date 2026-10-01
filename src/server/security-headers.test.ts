import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_BUILD } from "next/constants";
import { describe, expect, it } from "vitest";

import { env } from "@/server/env";

import nextConfig, { configFor } from "../../next.config";

type DeployEnv = Parameters<typeof configFor>[1];

const ALL_PATHS = "/:path*";
const API_PATHS = "/api/:path*";

/** The headers of the rule for `source`, keyed by lower-case name. */
async function headersFor(
  source: string,
  deployEnv: DeployEnv = "local",
  phase: string = PHASE_PRODUCTION_BUILD,
): Promise<Map<string, string>> {
  const rules = (await configFor(phase, deployEnv).headers?.()) ?? [];
  const matching = rules.filter((rule) => rule.source === source);
  expect(matching, `one rule for ${source}`).toHaveLength(1);
  return new Map(matching[0]!.headers.map(({ key, value }) => [key.toLowerCase(), value]));
}

/** The policy's directives: name to its list of sources. */
async function policy(
  deployEnv: DeployEnv = "local",
  phase: string = PHASE_PRODUCTION_BUILD,
): Promise<Map<string, string[]>> {
  const value = (await headersFor(ALL_PATHS, deployEnv, phase)).get("content-security-policy");
  expect(value, "Content-Security-Policy").toBeDefined();
  const directives = value!
    .split(";")
    .map((directive) => directive.trim().split(/\s+/))
    .map(([name, ...sources]): [string, string[]] => [name!, sources]);
  expect(new Set(directives.map(([name]) => name)).size, "no directive twice").toBe(
    directives.length,
  );
  return new Map(directives);
}

describe("next.config.ts", () => {
  it("does not send X-Powered-By", () => {
    expect(nextConfig(PHASE_PRODUCTION_BUILD).poweredByHeader).toBe(false);
  });

  it("builds its headers from the validated DEPLOY_ENV", async () => {
    const fromDefault = await nextConfig(PHASE_PRODUCTION_BUILD).headers?.();
    expect(fromDefault).toBeDefined();
    expect(fromDefault).toEqual(
      await configFor(PHASE_PRODUCTION_BUILD, env.DEPLOY_ENV).headers?.(),
    );
  });
});

describe("headers on every path", () => {
  it.each([
    ["x-content-type-options", "nosniff"],
    ["referrer-policy", "strict-origin-when-cross-origin"],
    ["x-frame-options", "DENY"],
    ["cross-origin-opener-policy", "same-origin"],
  ])("sends %s: %s", async (name, value) => {
    expect((await headersFor(ALL_PATHS)).get(name)).toBe(value);
  });

  it("turns off camera, microphone, geolocation, payment and usb", async () => {
    const features = (await headersFor(ALL_PATHS)).get("permissions-policy")?.split(/,\s*/);
    expect(features).toEqual(
      expect.arrayContaining([
        "camera=()",
        "microphone=()",
        "geolocation=()",
        "payment=()",
        "usb=()",
      ]),
    );
  });

  it("leaves the features the app uses switched on", async () => {
    // Lesson audio starts by itself (autoplay) and the admin copies invite links (clipboard).
    const value = (await headersFor(ALL_PATHS)).get("permissions-policy");
    expect(value).toBeDefined();
    expect(value).not.toMatch(/autoplay|clipboard|speaker|fullscreen/);
  });

  it("leaves Cache-Control to the pages", async () => {
    expect((await headersFor(ALL_PATHS)).has("cache-control")).toBe(false);
    expect((await headersFor(ALL_PATHS, "production")).has("cache-control")).toBe(false);
  });
});

describe("Content-Security-Policy", () => {
  it.each([
    ["default-src", ["'self'"]],
    ["script-src", ["'self'", "'unsafe-inline'"]],
    ["style-src", ["'self'", "'unsafe-inline'"]],
    ["img-src", ["'self'", "data:", "blob:"]],
    ["font-src", ["'self'"]],
    ["connect-src", ["'self'"]],
    ["media-src", ["'self'"]],
    ["manifest-src", ["'self'"]],
    ["worker-src", ["'self'"]],
    ["object-src", ["'none'"]],
    ["base-uri", ["'none'"]],
    ["form-action", ["'self'"]],
    ["frame-ancestors", ["'none'"]],
  ])("sets %s to %j", async (name, sources) => {
    expect((await policy()).get(name)).toEqual(sources);
  });

  it("has no directive beyond the listed ones outside production", async () => {
    expect((await policy()).size).toBe(13);
  });

  it.each<[DeployEnv, string]>([
    ["local", PHASE_PRODUCTION_BUILD],
    ["production", PHASE_PRODUCTION_BUILD],
    ["local", PHASE_DEVELOPMENT_SERVER],
  ])("names no host and no wildcard (%s, %s)", async (deployEnv, phase) => {
    const sources = [...(await policy(deployEnv, phase)).values()].flat();
    expect(sources.length).toBeGreaterThan(0);
    // Only quoted keywords and the two scheme sources: nothing with a dot, a slash or a star.
    for (const source of sources) expect(source).toMatch(/^('[a-z-]+'|data:|blob:)$/);
  });

  it("allows eval under next dev only", async () => {
    expect((await policy("local", PHASE_DEVELOPMENT_SERVER)).get("script-src")).toContain(
      "'unsafe-eval'",
    );
    for (const deployEnv of ["local", "production"] as const) {
      const header = (await headersFor(ALL_PATHS, deployEnv)).get("content-security-policy");
      expect(header).not.toContain("unsafe-eval");
    }
  });
});

describe("HTTPS-only headers", () => {
  it("sends no HSTS and no upgrade-insecure-requests outside production", async () => {
    // A browser that saw HSTS on the https://localhost preview would refuse http://localhost:3000.
    for (const phase of [PHASE_PRODUCTION_BUILD, PHASE_DEVELOPMENT_SERVER]) {
      const headers = await headersFor(ALL_PATHS, "local", phase);
      expect(headers.has("strict-transport-security")).toBe(false);
      expect(headers.get("content-security-policy")).not.toContain("upgrade-insecure-requests");
    }
  });

  it("sends two years of HSTS with subdomains in production", async () => {
    expect((await headersFor(ALL_PATHS, "production")).get("strict-transport-security")).toBe(
      "max-age=63072000; includeSubDomains",
    );
  });

  it("upgrades insecure requests in production", async () => {
    expect((await policy("production")).get("upgrade-insecure-requests")).toEqual([]);
  });

  it("keeps every other header and directive in production", async () => {
    const local = await headersFor(ALL_PATHS);
    const production = await headersFor(ALL_PATHS, "production");
    for (const [name, value] of local) {
      if (name !== "content-security-policy") expect(production.get(name)).toBe(value);
    }
    const productionPolicy = await policy("production");
    for (const [name, sources] of await policy()) {
      expect(productionPolicy.get(name)).toEqual(sources);
    }
  });
});

describe("headers on /api", () => {
  it.each<DeployEnv>(["local", "production"])(
    "tells caches not to store an answer (%s)",
    async (deployEnv) => {
      expect((await headersFor(API_PATHS, deployEnv)).get("cache-control")).toBe("no-store");
    },
  );

  it("comes after the rule for every path, so it adds to it", async () => {
    const rules = (await configFor(PHASE_PRODUCTION_BUILD, "local").headers?.()) ?? [];
    expect(rules.map((rule) => rule.source)).toEqual([ALL_PATHS, API_PATHS]);
  });
});
