import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ADMIN_ID, adminRequest, userWithCookie } from "@/server/admin/test-helpers";
import { setSignupMode } from "@/server/auth/test-helpers";
import { db } from "@/server/db/client";
import { user } from "@/server/db/schema";
import { resetDatabase } from "@/test/db";

import { PATCH } from "./route";

vi.mock("@/server/env", async (importActual) => {
  const actual = await importActual();
  return Object.assign({}, actual, {
    env: Object.assign({}, (actual as { env: object }).env, { ADMIN_USER_IDS: ["admin-user-id"] }),
  });
});

describe("PATCH /api/admin/users/[id] body", () => {
  beforeEach(async () => {
    await resetDatabase();
    await setSignupMode("public");
  });

  // Postgres refuses U+0000 in text: without a check the update throws and the answer is a 500.
  it("answers 400 for a ban reason with a NUL character and bans nobody", async () => {
    await userWithCookie("victim", "victim@example.com");
    const cookie = await userWithCookie(ADMIN_ID, "admin@example.com");
    const body = { isBanned: true, reason: "spam\u0000" };
    const url = "http://localhost:3000/api/admin/users/victim";
    const res = await PATCH(adminRequest("PATCH", url, cookie, body), {
      params: Promise.resolve({ id: "victim" }),
    });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "bad_request" });
    const [row] = await db.select().from(user).where(eq(user.id, "victim"));
    expect(row?.banned).toBe(false);
  });
});
