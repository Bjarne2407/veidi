import { beforeEach, describe, expect, it, vi } from "vitest";

import { putAccessResponseSchema } from "@/contracts/api";
import { getSignupMode } from "@/server/access";
import {
  ADMIN_ID,
  adminRequest,
  expectGuardDenials,
  plainTextRequest,
  userWithCookie,
} from "@/server/admin/test-helpers";
import { setSignupMode } from "@/server/auth/test-helpers";
import { db } from "@/server/db/client";
import { resetDatabase } from "@/test/db";

import { PUT } from "./route";

vi.mock("@/server/env", async (importActual) => {
  const actual = await importActual();
  return Object.assign({}, actual, {
    env: Object.assign({}, (actual as { env: object }).env, { ADMIN_USER_IDS: ["admin-user-id"] }),
  });
});

const URL_ = "http://localhost:3000/api/admin/access";

function put(cookie: string | undefined, body: unknown) {
  return PUT(adminRequest("PUT", URL_, cookie, body));
}

describe("PUT /api/admin/access", () => {
  beforeEach(async () => {
    await resetDatabase();
    await setSignupMode("public");
  });

  it("rejects callers who are not a fresh admin", async () => {
    await expectGuardDenials((cookie) => put(cookie, { signupMode: "invite" }));
    expect(await getSignupMode(db)).toBe("public");
  });

  it("answers 400 for a bad body and leaves the mode alone", async () => {
    const cookie = await userWithCookie(ADMIN_ID, "admin@example.com");
    for (const body of [{ signupMode: "open" }, {}, { signupMode: "public", extra: 1 }, "{nope"]) {
      const res = await put(cookie, body);
      expect(res.status).toBe(400);
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(await res.json()).toEqual({ error: "bad_request" });
    }
    expect(await getSignupMode(db)).toBe("public");
  });

  it("answers 400 for a non-JSON content type and leaves the mode alone", async () => {
    const cookie = await userWithCookie(ADMIN_ID, "admin@example.com");
    const res = await PUT(plainTextRequest("PUT", URL_, cookie, { signupMode: "invite" }));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "bad_request" });
    expect(await getSignupMode(db)).toBe("public");
  });

  it("accepts a JSON content type with a charset", async () => {
    const cookie = await userWithCookie(ADMIN_ID, "admin@example.com");
    const req = adminRequest("PUT", URL_, cookie, { signupMode: "invite" });
    req.headers.set("content-type", "application/json; charset=utf-8");
    expect((await PUT(req)).status).toBe(200);
    expect(await getSignupMode(db)).toBe("invite");
  });

  it("switches the signup mode both ways and stores it", async () => {
    const cookie = await userWithCookie(ADMIN_ID, "admin@example.com");
    await setSignupMode("invite");
    const toPublic = await put(cookie, { signupMode: "public" });
    expect(toPublic.status).toBe(200);
    expect(toPublic.headers.get("cache-control")).toBe("no-store");
    expect(putAccessResponseSchema.parse(await toPublic.json())).toEqual({ signupMode: "public" });
    expect(await getSignupMode(db)).toBe("public");

    const toInvite = await put(cookie, { signupMode: "invite" });
    expect(putAccessResponseSchema.parse(await toInvite.json())).toEqual({ signupMode: "invite" });
    expect(await getSignupMode(db)).toBe("invite");
  });
});
