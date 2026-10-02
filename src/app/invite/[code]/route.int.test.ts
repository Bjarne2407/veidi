import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { INVITE_COOKIE } from "@/server/access";
import { db } from "@/server/db/client";
import { invite } from "@/server/db/schema";
import { env } from "@/server/env";
import { resetDatabase } from "@/test/db";

import { GET } from "./route";

function call(code: string, origin = "https://veidi.test") {
  return GET(new NextRequest(`${origin}/invite/${encodeURIComponent(code)}`), {
    params: Promise.resolve({ code }),
  });
}

function expectRedirectHome(res: Response) {
  expect(res.status).toBe(307);
  expect(new URL(res.headers.get("location") ?? "").pathname).toBe("/");
}

describe("GET /invite/[code]", () => {
  const configuredUrl = env.BETTER_AUTH_URL;

  beforeEach(async () => {
    await resetDatabase();
    delete env.BETTER_AUTH_URL;
  });

  afterEach(() => {
    if (configuredUrl === undefined) delete env.BETTER_AUTH_URL;
    else env.BETTER_AUTH_URL = configuredUrl;
  });

  it("sets an HttpOnly invite cookie for a valid code and redirects home", async () => {
    await db.insert(invite).values({ code: "good", label: "test" });
    const res = await call("good");
    expectRedirectHome(res);
    const cookie = res.headers.get("set-cookie") ?? "";
    expect(cookie).toContain(`${INVITE_COOKIE}=good`);
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("Secure");
    expect(cookie).toMatch(/samesite=lax/i);
    expect(cookie).toContain("Max-Age=604800");
    expect(cookie).toContain("Path=/");
  });

  it("sets the cookie under the __Host- prefix: Secure, Path=/ and no Domain", async () => {
    const cookies = (await call("good")).headers.getSetCookie();
    expect(cookies).toHaveLength(1);
    const [name, ...attributes] = (cookies[0] ?? "").split("; ");
    expect(name).toBe("__Host-veidi_invite=good");
    expect(attributes).toContain("Secure");
    expect(attributes).toContain("Path=/");
    expect(cookies[0]).not.toMatch(/domain/i);
  });

  it("redirects to the configured origin, whatever host the request names", async () => {
    env.BETTER_AUTH_URL = "https://veidi.example";
    const res = await call("good", "https://evil.example");
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("https://veidi.example/");
  });

  it("redirects without a double slash when the configured origin ends in one", async () => {
    env.BETTER_AUTH_URL = "https://veidi.app/";
    const res = await call("good", "https://evil.example");
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("https://veidi.app/");
  });

  it("redirects to the request origin when no origin is configured", async () => {
    const res = await call("good");
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("https://veidi.test/");
  });

  it("answers every code the same way, whether it exists, is revoked, used up or unknown", async () => {
    await db.insert(invite).values([
      { code: "good", label: "test" },
      { code: "revoked", label: "test", revokedAt: new Date() },
      { code: "spent", label: "test", uses: 1 },
    ]);
    const shapes = [];
    for (const code of ["good", "revoked", "spent", "nope"]) {
      const res = await call(code);
      expectRedirectHome(res);
      shapes.push((res.headers.get("set-cookie") ?? "").replace(`=${code};`, "=<code>;"));
    }
    expect(new Set(shapes).size).toBe(1);
    expect(shapes[0]).toContain(`${INVITE_COOKIE}=<code>;`);
  });

  it.each([
    ["a 65-character", "a".repeat(65)],
    ["an empty", ""],
  ])("sets no cookie for %s code and redirects the same way", async (_name, code) => {
    if (code.length > 0) await db.insert(invite).values({ code, label: "test" });
    const res = await call(code);
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("https://veidi.test/");
    expect(res.headers.get("set-cookie")).toBeNull();
  });

  it("sets no cookie for a code with a NUL character, which Postgres would refuse where it is read", async () => {
    const res = await call("a\u0000b");
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("https://veidi.test/");
    expect(res.headers.get("set-cookie")).toBeNull();
  });
});
