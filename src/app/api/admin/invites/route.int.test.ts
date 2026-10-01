import { beforeEach, describe, expect, it, vi } from "vitest";

import { inviteSchema } from "@/contracts/api";
import {
  ADMIN_ID,
  adminRequest,
  expectGuardDenials,
  plainTextRequest,
  userWithCookie,
} from "@/server/admin/test-helpers";
import { setSignupMode } from "@/server/auth/test-helpers";
import { db } from "@/server/db/client";
import { invite } from "@/server/db/schema";
import { resetDatabase } from "@/test/db";

import { POST } from "./route";

vi.mock("@/server/env", async (importActual) => {
  const actual = await importActual();
  return Object.assign({}, actual, {
    env: Object.assign({}, (actual as { env: object }).env, { ADMIN_USER_IDS: ["admin-user-id"] }),
  });
});

const URL_ = "http://localhost:3000/api/admin/invites";

function post(cookie: string | undefined, body: unknown) {
  return POST(adminRequest("POST", URL_, cookie, body));
}

describe("POST /api/admin/invites", () => {
  beforeEach(async () => {
    await resetDatabase();
    await setSignupMode("public");
  });

  it("rejects callers who are not a fresh admin and creates nothing", async () => {
    await expectGuardDenials((cookie) => post(cookie, { label: "Anna" }));
    expect(await db.select().from(invite)).toHaveLength(0);
  });

  it("answers 400 for a bad body and creates nothing", async () => {
    const cookie = await userWithCookie(ADMIN_ID, "admin@example.com");
    const bad = [
      {},
      { label: "" },
      { label: "x".repeat(101) },
      { label: "Anna", maxUses: 0 },
      { label: "Anna", maxUses: 1001 },
      { label: "Anna", maxUses: 1.5 },
      { label: "Anna", extra: true },
      "{nope",
    ];
    for (const body of bad) {
      const res = await post(cookie, body);
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: "bad_request" });
    }
    expect(await db.select().from(invite)).toHaveLength(0);
  });

  it("answers 400 for a non-JSON content type and creates nothing", async () => {
    const cookie = await userWithCookie(ADMIN_ID, "admin@example.com");
    const res = await POST(plainTextRequest("POST", URL_, cookie, { label: "Anna" }));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "bad_request" });
    expect(await db.select().from(invite)).toHaveLength(0);
  });

  it("answers 400 for a valid invite in a 20 KiB body and creates nothing", async () => {
    const cookie = await userWithCookie(ADMIN_ID, "admin@example.com");
    // JSON.parse ignores trailing spaces, so only the size is wrong.
    const big = JSON.stringify({ label: "Anna" }).padEnd(20 * 1024, " ");
    const res = await post(cookie, big);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "bad_request" });
    expect(await db.select().from(invite)).toHaveLength(0);
  });

  // Postgres refuses U+0000 in text: without a check the insert throws and the answer is a 500.
  it("answers 400 for a label with a NUL character and creates nothing", async () => {
    const cookie = await userWithCookie(ADMIN_ID, "admin@example.com");
    const res = await post(cookie, { label: "An\u0000na" });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "bad_request" });
    expect(await db.select().from(invite)).toHaveLength(0);
  });

  it("creates an invite that defaults to one use and stores it", async () => {
    const cookie = await userWithCookie(ADMIN_ID, "admin@example.com");
    const res = await post(cookie, { label: "Anna" });
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const created = inviteSchema.parse(await res.json());
    expect(created).toMatchObject({ label: "Anna", maxUses: 1, uses: 0, revokedAt: null });
    expect(created.code).toMatch(/^[A-Za-z0-9_-]{22}$/);

    const rows = await db.select().from(invite);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ code: created.code, label: "Anna", maxUses: 1, uses: 0 });
  });

  it("creates an invite with the given max uses and a fresh code each time", async () => {
    const cookie = await userWithCookie(ADMIN_ID, "admin@example.com");
    const a = inviteSchema.parse(
      await (await post(cookie, { label: "Class", maxUses: 30 })).json(),
    );
    const b = inviteSchema.parse(
      await (await post(cookie, { label: "Class", maxUses: 30 })).json(),
    );
    expect(a.maxUses).toBe(30);
    expect(a.code).not.toBe(b.code);
  });
});
