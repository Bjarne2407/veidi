import { makeSignature } from "better-auth/crypto";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { DEFAULT_RETENTION, DEFAULT_SESSION_MINUTES, settingsSchema } from "@/contracts/api";
import { auth } from "@/server/auth";
import { setSignupMode } from "@/server/auth/test-helpers";
import { db } from "@/server/db/client";
import { userSettings } from "@/server/db/schema";
import { resetDatabase } from "@/test/db";

import { GET, PUT } from "./route";

async function userWithCookie(id: string, email: string) {
  const ctx = await auth.$context;
  const user = await ctx.internalAdapter.createUser({ id, name: id, email }, { method: "admin" });
  const created = await ctx.internalAdapter.createSession(user.id, false);
  const signature = await makeSignature(created.token, ctx.secret);
  const value = encodeURIComponent(`${created.token}.${signature}`);
  return { user, cookie: `${ctx.authCookies.sessionToken.name}=${value}` };
}

function get(cookie: string | undefined) {
  return GET(
    new Request("http://localhost:3000/api/settings", {
      headers: cookie ? { cookie } : {},
    }),
  );
}

function put(cookie: string | undefined, body: unknown) {
  return PUT(
    new Request("http://localhost:3000/api/settings", {
      method: "PUT",
      headers: {
        "content-type": "application/json",
        ...(cookie ? { cookie } : {}),
      },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

async function rows(userId: string) {
  return db.select().from(userSettings).where(eq(userSettings.userId, userId));
}

describe("GET /api/settings", () => {
  beforeEach(async () => {
    await resetDatabase();
    // An empty app_settings means invite mode, which refuses these test users.
    await setSignupMode("public");
  });

  it("answers 401 without a session", async () => {
    const res = await get(undefined);
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "unauthorized" });
  });

  it("returns the defaults without writing a row when none is stored", async () => {
    const { cookie, user } = await userWithCookie("u1", "u1@example.com");
    const res = await get(cookie);
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(settingsSchema.parse(await res.json())).toEqual({
      minutes: DEFAULT_SESSION_MINUTES,
      retention: DEFAULT_RETENTION,
    });
    expect(await rows(user.id)).toHaveLength(0);
  });
});

describe("PUT /api/settings", () => {
  beforeEach(async () => {
    await resetDatabase();
    // An empty app_settings means invite mode, which refuses these test users.
    await setSignupMode("public");
  });

  it("answers 401 without a session", async () => {
    const res = await put(undefined, { minutes: 5, retention: 0.9 });
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "unauthorized" });
  });

  it.each([
    { minutes: null, retention: 0.9 },
    { minutes: 15, retention: 0.7 },
    { minutes: 5, retention: 0.97 },
    { minutes: 10, retention: 0.85 },
  ])("saves %j and reads it back exactly", async (settings) => {
    const { cookie } = await userWithCookie("u1", "u1@example.com");
    const saved = await put(cookie, settings);
    expect(saved.status).toBe(200);
    expect(settingsSchema.parse(await saved.json())).toEqual(settings);

    const res = await get(cookie);
    expect(settingsSchema.parse(await res.json())).toEqual(settings);
  });

  it("updates the existing row on a second PUT", async () => {
    const { cookie, user } = await userWithCookie("u1", "u1@example.com");
    await put(cookie, { minutes: 5, retention: 0.9 });
    const [first] = await rows(user.id);

    await new Promise((r) => setTimeout(r, 20));
    const res = await put(cookie, { minutes: null, retention: 0.8 });
    expect(res.status).toBe(200);

    const after = await rows(user.id);
    expect(after).toHaveLength(1);
    expect(after[0]?.minutes).toBeNull();
    expect(after[0]?.updatedAt.getTime()).toBeGreaterThan(first?.updatedAt.getTime() ?? Infinity);
    expect(settingsSchema.parse(await (await get(cookie)).json())).toEqual({
      minutes: null,
      retention: 0.8,
    });
  });

  it.each([
    ["invalid JSON", "{nope"],
    ["minutes 7", { minutes: 7, retention: 0.9 }],
    ["retention 0.5", { minutes: 5, retention: 0.5 }],
    ["retention 0.99", { minutes: 5, retention: 0.99 }],
    ["a missing key", { minutes: 5 }],
    ["an extra key", { minutes: 5, retention: 0.9, theme: "dark" }],
  ])("answers 400 for %s and stores nothing", async (_name, body) => {
    const { cookie, user } = await userWithCookie("u1", "u1@example.com");
    const res = await put(cookie, body);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "bad_request" });
    expect(await rows(user.id)).toHaveLength(0);
  });

  it("keeps each user's settings separate", async () => {
    const one = await userWithCookie("u1", "u1@example.com");
    const two = await userWithCookie("u2", "u2@example.com");
    await put(one.cookie, { minutes: 15, retention: 0.7 });

    expect(settingsSchema.parse(await (await get(two.cookie)).json())).toEqual({
      minutes: DEFAULT_SESSION_MINUTES,
      retention: DEFAULT_RETENTION,
    });
    await put(two.cookie, { minutes: 5, retention: 0.95 });
    expect(settingsSchema.parse(await (await get(one.cookie)).json())).toEqual({
      minutes: 15,
      retention: 0.7,
    });
  });
});
