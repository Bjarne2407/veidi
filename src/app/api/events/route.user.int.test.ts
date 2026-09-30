import { beforeEach, describe, expect, it } from "vitest";

import { setSignupMode } from "@/server/auth/test-helpers";
import { db } from "@/server/db/client";
import { event } from "@/server/db/schema";
import { resetDatabase } from "@/test/db";

import { lesson, post, userWithCookie } from "./route.fixture";

const textPlain = "text/plain;charset=UTF-8";

describe("POST /api/events X-Veidi-User header", () => {
  beforeEach(async () => {
    await resetDatabase();
    // An empty app_settings means invite mode, which refuses these test users.
    await setSignupMode("public");
  });

  it("answers 409 and stores nothing when the header names another user", async () => {
    const one = await userWithCookie("u1", "u1@example.com");
    await userWithCookie("u2", "u2@example.com");
    const res = await post(one.cookie, { events: [lesson()] }, "application/json", "u2");
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "conflict" });
    expect(await db.$count(event)).toBe(0);
  });

  it("answers 409 to the text/plain keepalive when the header names another user", async () => {
    const one = await userWithCookie("u1", "u1@example.com");
    await userWithCookie("u2", "u2@example.com");
    const res = await post(one.cookie, { events: [lesson()] }, textPlain, "u2");
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "conflict" });
    expect(await db.$count(event)).toBe(0);
  });

  it("answers 400 and stores nothing when the header is missing", async () => {
    const { cookie } = await userWithCookie("u1", "u1@example.com");
    for (const asUser of [null, ""]) {
      const res = await post(cookie, { events: [lesson()] }, "application/json", asUser);
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: "bad_request" });
    }
    expect(await db.$count(event)).toBe(0);
  });

  it("answers 401 without a session before it looks at the header", async () => {
    const res = await post(undefined, { events: [lesson()] }, "application/json", "u2");
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "unauthorized" });
  });
});
