import { makeSignature } from "better-auth/crypto";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { auth } from "@/server/auth";
import { isAdmin } from "@/server/auth/guard";
import { db } from "@/server/db/client";
import { user } from "@/server/db/schema";
import { resetDatabase } from "@/test/db";

import { setSignupMode } from "./test-helpers";

const ADMIN_ID = "admin-user-id";

vi.mock("@/server/env", async (importActual) => {
  const actual = await importActual();
  return Object.assign({}, actual, {
    env: Object.assign({}, (actual as { env: object }).env, { ADMIN_USER_IDS: ["admin-user-id"] }),
  });
});

async function userWithCookie(id: string, email: string) {
  const ctx = await auth.$context;
  const user = await ctx.internalAdapter.createUser({ id, name: id, email }, { method: "admin" });
  const session = await ctx.internalAdapter.createSession(user.id, false);
  const signature = await makeSignature(session.token, ctx.secret);
  const value = encodeURIComponent(`${session.token}.${signature}`);
  return { user, cookie: `${ctx.authCookies.sessionToken.name}=${value}` };
}

function adminCall(path: string, method: "GET" | "POST", cookie: string, ip: string) {
  return auth.handler(
    new Request(`http://localhost:3000/api/auth/admin/${path}`, {
      method,
      headers: {
        cookie,
        origin: "http://localhost:3000",
        "cf-connecting-ip": ip,
        "content-type": "application/json",
      },
      ...(method === "POST" ? { body: "{}" } : {}),
    }),
  );
}

describe("admin plugin", () => {
  beforeEach(async () => {
    await resetDatabase();
    await setSignupMode("public");
  });

  it("answers 404 on every plugin admin endpoint, for an admin and for anyone else", async () => {
    const admin = await userWithCookie(ADMIN_ID, "admin@example.com");
    const other = await userWithCookie("other-user-id", "other@example.com");
    const calls = [
      ["list-users", "GET"],
      ["remove-user", "POST"],
      ["ban-user", "POST"],
      ["impersonate-user", "POST"],
    ] as const;

    let n = 0;
    for (const [path, method] of calls) {
      n += 1;
      expect((await adminCall(path, method, admin.cookie, `203.0.113.${n}`)).status).toBe(404);
      expect((await adminCall(path, method, other.cookie, `203.0.114.${n}`)).status).toBe(404);
    }
  });

  it("treats a user in ADMIN_USER_IDS as admin without writing role admin to the user row", async () => {
    const admin = await userWithCookie(ADMIN_ID, "admin@example.com");
    const other = await userWithCookie("other-user-id", "other@example.com");

    expect(isAdmin(admin.user)).toBe(true);
    expect(isAdmin(other.user)).toBe(false);
    const [row] = await db.select().from(user).where(eq(user.id, ADMIN_ID));
    expect(row?.role).toBe("user");
  });
});
