import { makeSignature } from "better-auth/crypto";
import { v7 as uuidv7 } from "uuid";

import { auth } from "@/server/auth";

import { GET, POST } from "./route";

const userIdByCookie = new Map<string, string>();

export async function userWithCookie(id: string, email: string) {
  const ctx = await auth.$context;
  const user = await ctx.internalAdapter.createUser({ id, name: id, email }, { method: "admin" });
  const created = await ctx.internalAdapter.createSession(user.id, false);
  const signature = await makeSignature(created.token, ctx.secret);
  const value = encodeURIComponent(`${created.token}.${signature}`);
  const cookie = `${ctx.authCookies.sessionToken.name}=${value}`;
  userIdByCookie.set(cookie, user.id);
  return { user, cookie };
}

export function lesson(overrides: Record<string, unknown> = {}) {
  return {
    id: uuidv7(),
    at: Date.now() - 1000,
    offsetMin: 180,
    kind: "lesson",
    ref: "u01-l1",
    data: {},
    ...overrides,
  };
}

export function post(
  cookie: string | undefined,
  body: unknown,
  contentType: string | null = "application/json",
  // undefined: the cookie's own user. null: send no header.
  asUser?: string | null,
) {
  const claimed = asUser === undefined && cookie ? userIdByCookie.get(cookie) : asUser;
  return POST(
    new Request("http://localhost:3000/api/events", {
      method: "POST",
      headers: {
        ...(contentType ? { "content-type": contentType } : {}),
        ...(cookie ? { cookie } : {}),
        ...(claimed ? { "x-veidi-user": claimed } : {}),
      },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

export function get(cookie: string | undefined) {
  return GET(
    new Request("http://localhost:3000/api/events", {
      headers: cookie ? { cookie } : {},
    }),
  );
}
