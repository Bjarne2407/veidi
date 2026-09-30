import { makeSignature } from "better-auth/crypto";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { session, user as userTable } from "@/server/db/schema";
import { resetDatabase } from "@/test/db";

import { isAdmin, requireAdmin, requireSession } from "./guard";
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
  const created = await ctx.internalAdapter.createSession(user.id, false);
  const signature = await makeSignature(created.token, ctx.secret);
  const value = encodeURIComponent(`${created.token}.${signature}`);
  return { user, cookie: `${ctx.authCookies.sessionToken.name}=${value}` };
}

function reqWith(cookie?: string) {
  return new Request("http://localhost:3000/api/x", {
    headers: cookie ? { cookie } : {},
  });
}

async function expectDenied(res: SessionResponse, status: 401 | 403, error: string) {
  expect(res).toBeInstanceOf(Response);
  const response = res as Response;
  expect(response.status).toBe(status);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(await response.json()).toEqual({ error });
}

type SessionResponse = Awaited<ReturnType<typeof requireSession>>;

describe("route guards", () => {
  beforeEach(async () => {
    await resetDatabase();
    await setSignupMode("public");
  });

  it("answers 401 to both guards when there is no cookie", async () => {
    await expectDenied(await requireSession(reqWith()), 401, "unauthorized");
    await expectDenied(await requireAdmin(reqWith()), 401, "unauthorized");
  });

  it("answers 401 to an unsigned or garbage cookie", async () => {
    const name = (await auth.$context).authCookies.sessionToken.name;
    await expectDenied(await requireSession(reqWith(`${name}=garbage`)), 401, "unauthorized");
    await expectDenied(await requireAdmin(reqWith(`${name}=abc.def`)), 401, "unauthorized");
  });

  it("answers 401 when the session has expired", async () => {
    const { cookie, user } = await userWithCookie(ADMIN_ID, "admin@example.com");
    await db
      .update(session)
      .set({ expiresAt: new Date(Date.now() - 60_000) })
      .where(eq(session.userId, user.id));

    await expectDenied(await requireSession(reqWith(cookie)), 401, "unauthorized");
    await expectDenied(await requireAdmin(reqWith(cookie)), 401, "unauthorized");
  });

  it("lets a guest through requireSession and refuses it on requireAdmin", async () => {
    const res = await auth.handler(
      new Request("http://localhost:3000/api/auth/sign-in/anonymous", {
        method: "POST",
        headers: { origin: "http://localhost:3000", "content-type": "application/json" },
        body: "{}",
      }),
    );
    const cookie =
      (
        res.headers
          .getSetCookie()
          .find((c) => c.startsWith("__Secure-better-auth.session_token=")) ?? ""
      ).split(";")[0] ?? "";

    const guest = await requireSession(reqWith(cookie));
    expect(guest).not.toBeInstanceOf(Response);
    expect((guest as { isAnonymous?: boolean | null }).isAnonymous).toBe(true);
    await expectDenied(await requireAdmin(reqWith(cookie)), 403, "forbidden");
  });

  it("refuses a normal user on requireAdmin but accepts them on requireSession", async () => {
    const { cookie, user } = await userWithCookie("other-user-id", "other@example.com");

    const result = await requireSession(reqWith(cookie));
    expect(result).toMatchObject({ id: user.id });
    await expectDenied(await requireAdmin(reqWith(cookie)), 403, "forbidden");
  });

  it("accepts a user listed in ADMIN_USER_IDS on requireAdmin", async () => {
    const { cookie } = await userWithCookie(ADMIN_ID, "admin@example.com");

    expect(await requireAdmin(reqWith(cookie))).toMatchObject({ id: ADMIN_ID });
  });

  it("accepts a user with role admin on the row on requireAdmin", async () => {
    const { cookie, user } = await userWithCookie("role-admin-id", "role@example.com");
    await db.update(userTable).set({ role: "user,admin" }).where(eq(userTable.id, user.id));

    expect(await requireAdmin(reqWith(cookie))).toMatchObject({ id: "role-admin-id" });
  });
});

describe("isAdmin", () => {
  it("matches a listed id or an admin entry in the comma separated roles only", () => {
    expect(isAdmin({ id: ADMIN_ID, role: "user" })).toBe(true);
    expect(isAdmin({ id: "x", role: "user,admin" })).toBe(true);
    expect(isAdmin({ id: "x", role: null })).toBe(false);
    expect(isAdmin({ id: "x", role: "administrator" })).toBe(false);
  });
});
