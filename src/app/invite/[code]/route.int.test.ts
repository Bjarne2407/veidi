import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it } from "vitest";

import { db } from "@/server/db/client";
import { invite } from "@/server/db/schema";
import { resetDatabase } from "@/test/db";

import { GET } from "./route";

function call(code: string) {
  return GET(new NextRequest(`https://veidi.test/invite/${encodeURIComponent(code)}`), {
    params: Promise.resolve({ code }),
  });
}

function expectRedirectHome(res: Response) {
  expect(res.status).toBe(307);
  expect(new URL(res.headers.get("location") ?? "").pathname).toBe("/");
}

describe("GET /invite/[code]", () => {
  beforeEach(resetDatabase);

  it("sets an HttpOnly invite cookie for a valid code and redirects home", async () => {
    await db.insert(invite).values({ code: "good", label: "test" });
    const res = await call("good");
    expectRedirectHome(res);
    const cookie = res.headers.get("set-cookie") ?? "";
    expect(cookie).toContain("veidi_invite=good");
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("Secure");
    expect(cookie).toMatch(/samesite=lax/i);
    expect(cookie).toContain("Max-Age=604800");
    expect(cookie).toContain("Path=/");
  });

  it("redirects home without a cookie for an unknown code", async () => {
    const res = await call("nope");
    expectRedirectHome(res);
    expect(res.headers.get("set-cookie")).toBeNull();
  });

  it("sets no cookie for a revoked or used-up code", async () => {
    await db.insert(invite).values([
      { code: "revoked", label: "test", revokedAt: new Date() },
      { code: "spent", label: "test", uses: 1 },
    ]);
    for (const code of ["revoked", "spent"]) {
      const res = await call(code);
      expectRedirectHome(res);
      expect(res.headers.get("set-cookie")).toBeNull();
    }
  });

  it("sets no cookie for an over-long code", async () => {
    const code = "a".repeat(65);
    await db.insert(invite).values({ code, label: "test" });
    const res = await call(code);
    expectRedirectHome(res);
    expect(res.headers.get("set-cookie")).toBeNull();
  });
});
