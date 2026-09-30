import { makeSignature } from "better-auth/crypto";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { auth } from "@/server/auth";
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

function listUsers(cookie: string, ip: string) {
  return auth.handler(
    new Request("http://localhost:3000/api/auth/admin/list-users", {
      headers: { cookie, origin: "http://localhost:3000", "cf-connecting-ip": ip },
    }),
  );
}

describe("admin plugin", () => {
  beforeEach(async () => {
    await resetDatabase();
    await setSignupMode("public");
  });

  it("lets a user in ADMIN_USER_IDS list users and refuses everyone else", async () => {
    const admin = await userWithCookie(ADMIN_ID, "admin@example.com");
    const other = await userWithCookie("other-user-id", "other@example.com");

    expect((await listUsers(admin.cookie, "203.0.113.1")).status).toBe(200);
    expect((await listUsers(other.cookie, "203.0.113.2")).status).toBe(403);
  });

  it("grants permission at check time without writing role admin to the user row", async () => {
    const admin = await userWithCookie(ADMIN_ID, "admin@example.com");
    const other = await userWithCookie("other-user-id", "other@example.com");
    const check = (userId: string) =>
      auth.api.userHasPermission({ body: { userId, permissions: { user: ["list"] } } });

    expect((await check(admin.user.id)).success).toBe(true);
    expect((await check(other.user.id)).success).toBe(false);
    const [row] = await db.select().from(user).where(eq(user.id, ADMIN_ID));
    expect(row?.role).toBe("user");
  });
});
