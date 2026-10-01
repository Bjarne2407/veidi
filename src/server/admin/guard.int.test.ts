import { makeSignature } from "better-auth/crypto";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { auth } from "@/server/auth";
import { setSignupMode } from "@/server/auth/test-helpers";
import { db } from "@/server/db/client";
import { session } from "@/server/db/schema";
import { resetDatabase } from "@/test/db";

import {
  ADMIN_REASON_HEADER,
  ADMIN_REASON_STALE_SIGN_IN,
  ADMIN_SIGN_IN_MAX_AGE_MS,
  adminPageAccess,
  requireFreshAdmin,
} from "./guard";

const ADMIN_ID = "admin-user-id";
const NOW = new Date("2026-10-01T12:00:00Z");
const HOUR = 60 * 60 * 1000;

vi.mock("@/server/env", async (importActual) => {
  const actual = await importActual();
  return Object.assign({}, actual, {
    env: Object.assign({}, (actual as { env: object }).env, { ADMIN_USER_IDS: ["admin-user-id"] }),
  });
});

async function userWithCookie(id: string, email: string, signedInAgoMs = 0) {
  const ctx = await auth.$context;
  const user = await ctx.internalAdapter.createUser({ id, name: id, email }, { method: "admin" });
  const created = await ctx.internalAdapter.createSession(user.id, false);
  await db
    .update(session)
    .set({ createdAt: new Date(NOW.getTime() - signedInAgoMs) })
    .where(eq(session.userId, user.id));
  const signature = await makeSignature(created.token, ctx.secret);
  const value = encodeURIComponent(`${created.token}.${signature}`);
  return `${ctx.authCookies.sessionToken.name}=${value}`;
}

async function guestCookie() {
  const res = await auth.handler(
    new Request("http://localhost:3000/api/auth/sign-in/anonymous", {
      method: "POST",
      headers: { origin: "http://localhost:3000", "content-type": "application/json" },
      body: "{}",
    }),
  );
  return (
    (
      res.headers.getSetCookie().find((c) => c.startsWith("__Secure-better-auth.session_token=")) ??
      ""
    ).split(";")[0] ?? ""
  );
}

function headersWith(cookie?: string) {
  return new Headers(cookie ? { cookie } : {});
}

function reqWith(cookie?: string) {
  return new Request("http://localhost:3000/api/admin/x", { headers: headersWith(cookie) });
}

async function expectDenied(res: unknown, status: 401 | 403, error: string, reason?: string) {
  expect(res).toBeInstanceOf(Response);
  const response = res as Response;
  expect(response.status).toBe(status);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(response.headers.get(ADMIN_REASON_HEADER)).toBe(reason ?? null);
  expect(await response.json()).toEqual({ error });
}

describe("admin guards", () => {
  beforeEach(async () => {
    await resetDatabase();
    await setSignupMode("public");
  });

  it("answers 401 without a reason and sends the page to log in when there is no cookie", async () => {
    await expectDenied(await requireFreshAdmin(reqWith(), NOW), 401, "unauthorized");
    expect(await adminPageAccess(headersWith(), NOW)).toBe("login");
  });

  it("answers 403 and hides the page from a guest", async () => {
    const cookie = await guestCookie();
    await expectDenied(await requireFreshAdmin(reqWith(cookie), new Date()), 403, "forbidden");
    expect(await adminPageAccess(headersWith(cookie))).toBe("not_found");
  });

  it("answers 403 and hides the page from a signed-in user who is not an admin", async () => {
    const cookie = await userWithCookie("other-user-id", "other@example.com");
    await expectDenied(await requireFreshAdmin(reqWith(cookie), NOW), 403, "forbidden");
    expect(await adminPageAccess(headersWith(cookie), NOW)).toBe("not_found");
  });

  it("lets an admin with a sign-in from the last hour through", async () => {
    const cookie = await userWithCookie(ADMIN_ID, "admin@example.com", HOUR);
    expect(await requireFreshAdmin(reqWith(cookie), NOW)).toMatchObject({ id: ADMIN_ID });
    expect(await adminPageAccess(headersWith(cookie), NOW)).toBe("ok");
  });

  it("still lets an admin through at exactly 12 hours", async () => {
    const cookie = await userWithCookie(ADMIN_ID, "admin@example.com", ADMIN_SIGN_IN_MAX_AGE_MS);
    expect(await requireFreshAdmin(reqWith(cookie), NOW)).toMatchObject({ id: ADMIN_ID });
    expect(await adminPageAccess(headersWith(cookie), NOW)).toBe("ok");
  });

  it("answers 401 with a stale sign-in reason for an admin who signed in 13 hours ago", async () => {
    const cookie = await userWithCookie(ADMIN_ID, "admin@example.com", 13 * HOUR);
    await expectDenied(
      await requireFreshAdmin(reqWith(cookie), NOW),
      401,
      "unauthorized",
      ADMIN_REASON_STALE_SIGN_IN,
    );
  });

  it("sends an admin who signed in 13 hours ago to the log-in screen", async () => {
    const cookie = await userWithCookie(ADMIN_ID, "admin@example.com", 13 * HOUR);
    expect(await adminPageAccess(headersWith(cookie), NOW)).toBe("login");
  });
});
