import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ADMIN_ID, adminRequest, userWithCookie } from "@/server/admin/test-helpers";
import { auth } from "@/server/auth";
import { setSignupMode } from "@/server/auth/test-helpers";
import { db } from "@/server/db/client";
import { user } from "@/server/db/schema";
import { resetDatabase } from "@/test/db";

import { DELETE, PATCH } from "./route";

vi.mock("@/server/env", async (importActual) => {
  const actual = await importActual();
  return Object.assign({}, actual, {
    env: Object.assign({}, (actual as { env: object }).env, { ADMIN_USER_IDS: ["admin-user-id"] }),
  });
});

const url = (id: string) => `http://localhost:3000/api/admin/users/${encodeURIComponent(id)}`;

function patch(cookie: string, id: string) {
  return PATCH(adminRequest("PATCH", url(id), cookie, { isBanned: true }), {
    params: Promise.resolve({ id }),
  });
}

function del(cookie: string, id: string) {
  return DELETE(adminRequest("DELETE", url(id), cookie), { params: Promise.resolve({ id }) });
}

async function userRow(id: string) {
  const [row] = await db.select().from(user).where(eq(user.id, id));
  return row;
}

async function expectNotFound(res: Response) {
  expect(res.status).toBe(404);
  expect(res.headers.get("cache-control")).toBe("no-store");
  expect(await res.json()).toEqual({ error: "not_found" });
}

describe("/api/admin/users/[id] path parameter", () => {
  let cookie: string;

  beforeEach(async () => {
    await resetDatabase();
    await setSignupMode("public");
    cookie = await userWithCookie(ADMIN_ID, "admin@example.com");
  });

  // The row exists, so a 404 that leaves it alone shows the id never reached a statement.
  it("answers 404 for an id of 65 characters and runs no statement with it", async () => {
    const tooLong = "u".repeat(65);
    await userWithCookie(tooLong, "long@example.com");

    await expectNotFound(await patch(cookie, tooLong));
    expect((await userRow(tooLong))?.banned).toBe(false);
    await expectNotFound(await del(cookie, tooLong));
    expect(await userRow(tooLong)).toBeDefined();
  });

  // Postgres refuses U+0000 in a text parameter: without a check the statement throws, a 500.
  it("answers 404 for an id with a NUL character", async () => {
    for (const id of ["\u0000", "vic\u0000tim"]) {
      await expectNotFound(await patch(cookie, id));
      await expectNotFound(await del(cookie, id));
    }
  });

  it("answers 404 for an empty id", async () => {
    await expectNotFound(await patch(cookie, ""));
    await expectNotFound(await del(cookie, ""));
  });

  it("still bans and deletes a user whose id is 64 characters", async () => {
    const longest = "u".repeat(64);
    await userWithCookie(longest, "longest@example.com");

    expect((await patch(cookie, longest)).status).toBe(200);
    expect((await userRow(longest))?.banned).toBe(true);
    expect((await del(cookie, longest)).status).toBe(200);
    expect(await userRow(longest)).toBeUndefined();
  });

  it("still bans a user with an id as Better Auth makes them", async () => {
    const ctx = await auth.$context;
    const made = await ctx.internalAdapter.createUser(
      { name: "x", email: "made@example.com" },
      { method: "admin" },
    );
    expect(made.id).toHaveLength(32);

    expect((await patch(cookie, made.id)).status).toBe(200);
    expect((await userRow(made.id))?.banned).toBe(true);
  });
});
