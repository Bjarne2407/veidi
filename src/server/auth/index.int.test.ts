import { makeSignature } from "better-auth/crypto";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { session as sessionTable } from "@/server/db/schema";
import { resetDatabase } from "@/test/db";

import { setSignupMode } from "./test-helpers";

const DAY_MS = 24 * 60 * 60 * 1000;

async function createUserWithSession() {
  const ctx = await auth.$context;
  const user = await ctx.internalAdapter.createUser(
    { name: "Test", email: "test@example.com" },
    { method: "admin" },
  );
  const session = await ctx.internalAdapter.createSession(user.id, false);
  return { ctx, user, session };
}

describe("auth instance", () => {
  beforeEach(async () => {
    await resetDatabase();
    await setSignupMode("public");
  });

  it("creates a session that expires in 90 days and reads it back from its signed cookie", async () => {
    const { ctx, user, session } = await createUserWithSession();

    const msLeft = session.expiresAt.getTime() - Date.now();
    expect(msLeft).toBeGreaterThan(89 * DAY_MS);
    expect(msLeft).toBeLessThanOrEqual(90 * DAY_MS);

    const cookie = ctx.authCookies.sessionToken;
    const signature = await makeSignature(session.token, ctx.secret);
    const value = encodeURIComponent(`${session.token}.${signature}`);
    const result = await auth.api.getSession({
      headers: new Headers({ cookie: `${cookie.name}=${value}` }),
    });

    expect(result?.user.id).toBe(user.id);
    expect(result?.session.token).toBe(session.token);
  });

  it("rolls the session back to 90 days when it is read more than a day after the last update", async () => {
    const { ctx, session } = await createUserWithSession();
    // Better Auth decides on expiresAt: expiresAt - expiresIn + updateAge <= now.
    await db
      .update(sessionTable)
      .set({
        updatedAt: new Date(Date.now() - 2 * DAY_MS),
        expiresAt: new Date(Date.now() + 80 * DAY_MS),
      })
      .where(eq(sessionTable.id, session.id));

    const signature = await makeSignature(session.token, ctx.secret);
    const value = encodeURIComponent(`${session.token}.${signature}`);
    const result = await auth.api.getSession({
      headers: new Headers({ cookie: `${ctx.authCookies.sessionToken.name}=${value}` }),
    });
    expect(result?.session.token).toBe(session.token);

    const [row] = await db.select().from(sessionTable).where(eq(sessionTable.id, session.id));
    const msLeft = (row?.expiresAt.getTime() ?? 0) - Date.now();
    expect(msLeft).toBeGreaterThan(89 * DAY_MS);
    expect(msLeft).toBeLessThanOrEqual(90 * DAY_MS);
  });

  it("sends the session cookie Secure, HttpOnly and SameSite=Lax", async () => {
    const { ctx } = await createUserWithSession();
    expect(ctx.authCookies.sessionToken.name).toMatch(/^__Secure-/);
    expect(ctx.authCookies.sessionToken.attributes).toMatchObject({
      secure: true,
      httpOnly: true,
      sameSite: "lax",
    });
  });

  it("returns no session without a cookie", async () => {
    const result = await auth.api.getSession({ headers: new Headers() });
    expect(result).toBeNull();
  });
});
