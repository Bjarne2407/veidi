import { beforeEach, describe, expect, it } from "vitest";

import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { session, user } from "@/server/db/schema";
import { resetDatabase } from "@/test/db";

import { setSignupMode } from "./test-helpers";

const ORIGIN = "http://localhost:3000";

function signInAnonymously() {
  return auth.handler(
    new Request(`${ORIGIN}/api/auth/sign-in/anonymous`, {
      method: "POST",
      headers: { origin: ORIGIN, "content-type": "application/json" },
      body: "{}",
    }),
  );
}

function sessionCookie(res: Response): string {
  const found = res.headers
    .getSetCookie()
    .find((c) => c.startsWith("__Secure-better-auth.session_token="));
  expect(found).toBeDefined();
  return found ?? "";
}

describe("anonymous sign-in", () => {
  beforeEach(async () => {
    await resetDatabase();
    await setSignupMode("public");
  });

  it("creates one anonymous user and one session and sets a hardened cookie", async () => {
    const res = await signInAnonymously();
    expect(res.status).toBe(200);

    const setCookie = sessionCookie(res);
    expect(setCookie).toMatch(/;\s*Secure/i);
    expect(setCookie).toMatch(/;\s*HttpOnly/i);
    expect(setCookie).toMatch(/;\s*SameSite=Lax/i);

    const users = await db.select().from(user);
    const sessions = await db.select().from(session);
    expect(users).toHaveLength(1);
    expect(users[0]?.isAnonymous).toBe(true);
    expect(sessions).toHaveLength(1);
    expect(sessions[0]?.userId).toBe(users[0]?.id);
  });

  it("reads the anonymous session back with the cookie it set", async () => {
    const res = await signInAnonymously();
    const cookie = sessionCookie(res).split(";")[0] ?? "";

    const result = await auth.api.getSession({ headers: new Headers({ cookie }) });
    expect(result?.user.isAnonymous).toBe(true);
  });
});
