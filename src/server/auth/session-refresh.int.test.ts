import { registerHooks } from "node:module";

import { makeSignature } from "better-auth/crypto";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { session as sessionTable } from "@/server/db/schema";
import { resetDatabase } from "@/test/db";

import { requireSession } from "./guard";
import { setSignupMode } from "./test-helpers";

const DAY_MS = 24 * 60 * 60 * 1000;

interface CookieSet {
  name: string;
  value: string;
  options: unknown;
}
const cookieSets: CookieSet[] = [];
Object.assign(globalThis, { __cookieSets: cookieSets });

// Better Auth is loaded by Node, not Vite, so vi.mock cannot reach the
// "next/headers.js" it imports lazily. Redirect that one specifier instead, to a
// fake with no request scope but a cookie store that records set().
const FAKE_NEXT_HEADERS = `
export const headers = async () => new Headers();
export const cookies = async () => ({
  set: (name, value, options) => globalThis.__cookieSets.push({ name, value, options }),
});`;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier !== "next/headers.js") return nextResolve(specifier, context);
    const url = `data:text/javascript,${encodeURIComponent(FAKE_NEXT_HEADERS)}`;
    return { url, format: "module", shortCircuit: true };
  },
});

async function sessionWithCookie() {
  const ctx = await auth.$context;
  const user = await ctx.internalAdapter.createUser(
    { id: "u1", name: "u1", email: "u1@example.com" },
    { method: "admin" },
  );
  const created = await ctx.internalAdapter.createSession(user.id, false);
  const signature = await makeSignature(created.token, ctx.secret);
  const value = `${created.token}.${signature}`;
  const name = ctx.authCookies.sessionToken.name;
  return { user, created, name, value, cookie: `${name}=${encodeURIComponent(value)}` };
}

function reqWith(cookie: string) {
  return new Request("http://localhost:3000/api/x", { headers: { cookie } });
}

describe("session cookie refresh in route handlers", () => {
  beforeEach(async () => {
    cookieSets.length = 0;
    await resetDatabase();
    await setSignupMode("public");
  });

  it("forwards the rolled session cookie and extends the row", async () => {
    const { user, created, name, value, cookie } = await sessionWithCookie();
    await db
      .update(sessionTable)
      .set({
        updatedAt: new Date(Date.now() - 2 * DAY_MS),
        expiresAt: new Date(Date.now() + 80 * DAY_MS),
      })
      .where(eq(sessionTable.id, created.id));

    const result = await requireSession(reqWith(cookie));
    expect(result).not.toBeInstanceOf(Response);
    expect((result as { id: string }).id).toBe(user.id);

    expect(cookieSets).toHaveLength(1);
    const [set] = cookieSets;
    expect(set?.name).toBe(name);
    expect(name).toBe("__Secure-better-auth.session_token");
    // The forwarded value reads the same session back.
    const readBack = await auth.api.getSession({
      headers: new Headers({ cookie: `${name}=${encodeURIComponent(set?.value ?? "")}` }),
    });
    expect(readBack?.session.token).toBe(created.token);
    expect(decodeURIComponent(set?.value ?? "")).toBe(value);
    expect(set?.options).toMatchObject({
      secure: true,
      httpOnly: true,
      sameSite: "lax",
      maxAge: 90 * 24 * 60 * 60,
    });

    const [row] = await db.select().from(sessionTable).where(eq(sessionTable.id, created.id));
    const msLeft = (row?.expiresAt.getTime() ?? 0) - Date.now();
    expect(msLeft).toBeGreaterThan(89 * DAY_MS);
    expect(msLeft).toBeLessThanOrEqual(90 * DAY_MS);
  });

  it("sets no cookie when no refresh is due", async () => {
    const { user, cookie } = await sessionWithCookie();
    const result = await requireSession(reqWith(cookie));
    expect((result as { id: string }).id).toBe(user.id);
    expect(cookieSets).toHaveLength(0);
  });
});
