// Shared setup for admin integration tests. Each test file mocks ADMIN_USER_IDS
// itself (vi.mock is per file) with ADMIN_ID.
import { makeSignature } from "better-auth/crypto";
import { eq } from "drizzle-orm";
import { expect } from "vitest";

import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { session } from "@/server/db/schema";

import { ADMIN_REASON_HEADER, ADMIN_REASON_STALE_SIGN_IN } from "./guard-reasons";

export const ADMIN_ID = "admin-user-id";
export const HOUR = 60 * 60 * 1000;

// A user with a signed session cookie whose sign-in is `signedInAgoMs` before `now`.
export async function userWithCookie(
  id: string,
  email: string,
  signedInAgoMs = 0,
  now: Date = new Date(),
) {
  const ctx = await auth.$context;
  const user = await ctx.internalAdapter.createUser({ id, name: id, email }, { method: "admin" });
  const created = await ctx.internalAdapter.createSession(user.id, false);
  await db
    .update(session)
    .set({ createdAt: new Date(now.getTime() - signedInAgoMs) })
    .where(eq(session.userId, user.id));
  const signature = await makeSignature(created.token, ctx.secret);
  const value = encodeURIComponent(`${created.token}.${signature}`);
  return `${ctx.authCookies.sessionToken.name}=${value}`;
}

export async function guestCookie() {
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

export function adminRequest(
  method: string,
  url: string,
  cookie?: string,
  body?: unknown,
): Request {
  const headers = new Headers(cookie ? { cookie } : {});
  const init: RequestInit = { method, headers };
  if (body !== undefined) {
    headers.set("content-type", "application/json");
    init.body = typeof body === "string" ? body : JSON.stringify(body);
  }
  return new Request(url, init);
}

// A request as a cross-site form post would send it: valid JSON text, but `text/plain`.
export function plainTextRequest(
  method: string,
  url: string,
  cookie: string | undefined,
  body: unknown,
): Request {
  const headers = new Headers({ "content-type": "text/plain" });
  if (cookie) headers.set("cookie", cookie);
  return new Request(url, { method, headers, body: JSON.stringify(body) });
}

async function expectDenied(res: Response, status: 401 | 403, reason?: string) {
  expect(res.status).toBe(status);
  expect(res.headers.get("cache-control")).toBe("no-store");
  expect(res.headers.get(ADMIN_REASON_HEADER)).toBe(reason ?? null);
  expect(await res.json()).toEqual({ error: status === 401 ? "unauthorized" : "forbidden" });
}

// The guard cases every admin route shares. `call` sends the request with the cookie.
export async function expectGuardDenials(call: (cookie?: string) => Promise<Response>) {
  await expectDenied(await call(), 401);
  await expectDenied(await call(await userWithCookie("plain-user-id", "plain@example.com")), 403);
  await expectDenied(await call(await guestCookie()), 403);
  const stale = await userWithCookie(ADMIN_ID, "admin@example.com", 13 * HOUR);
  await expectDenied(await call(stale), 401, ADMIN_REASON_STALE_SIGN_IN);
}
