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
    expect(shapes[0]).toContain("veidi_invite=<code>;");
  });

  it("sets no cookie for an over-long code", async () => {
    const code = "a".repeat(65);
    await db.insert(invite).values({ code, label: "test" });
    const res = await call(code);
    expectRedirectHome(res);
    expect(res.headers.get("set-cookie")).toBeNull();
  });
});
