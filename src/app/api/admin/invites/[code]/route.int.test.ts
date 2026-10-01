import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { inviteSchema } from "@/contracts/api";
import { isInviteUsable } from "@/server/access";
import {
  ADMIN_ID,
  adminRequest,
  expectGuardDenials,
  userWithCookie,
} from "@/server/admin/test-helpers";
import { setSignupMode } from "@/server/auth/test-helpers";
import { db } from "@/server/db/client";
import { invite } from "@/server/db/schema";
import { resetDatabase } from "@/test/db";

import { DELETE } from "./route";

vi.mock("@/server/env", async (importActual) => {
  const actual = await importActual();
  return Object.assign({}, actual, {
    env: Object.assign({}, (actual as { env: object }).env, { ADMIN_USER_IDS: ["admin-user-id"] }),
  });
});

function del(cookie: string | undefined, code: string) {
  const url = `http://localhost:3000/api/admin/invites/${encodeURIComponent(code)}`;
  return DELETE(adminRequest("DELETE", url, cookie), { params: Promise.resolve({ code }) });
}

describe("DELETE /api/admin/invites/[code]", () => {
  beforeEach(async () => {
    await resetDatabase();
    await setSignupMode("public");
    await db.insert(invite).values({ code: "code-1", label: "Anna", maxUses: 1 });
  });

  it("rejects callers who are not a fresh admin and keeps the invite usable", async () => {
    await expectGuardDenials((cookie) => del(cookie, "code-1"));
    expect(await isInviteUsable(db, "code-1")).toBe(true);
  });

  it("answers 404 for an unknown code", async () => {
    const cookie = await userWithCookie(ADMIN_ID, "admin@example.com");
    const res = await del(cookie, "nope");
    expect(res.status).toBe(404);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual({ error: "not_found" });
  });

  // The row exists, so a 404 that leaves it usable shows the code never reached a statement.
  it("answers 404 for a code of 65 characters and runs no statement with it", async () => {
    const cookie = await userWithCookie(ADMIN_ID, "admin@example.com");
    const tooLong = "c".repeat(65);
    await db.insert(invite).values({ code: tooLong, label: "Long", maxUses: 1 });
    const res = await del(cookie, tooLong);
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "not_found" });
    expect(await isInviteUsable(db, tooLong)).toBe(true);
  });

  // Postgres refuses U+0000 in a text parameter: without a check the statement throws, a 500.
  it("answers 404 for an empty code and for one with a NUL character", async () => {
    const cookie = await userWithCookie(ADMIN_ID, "admin@example.com");
    for (const code of ["", "\u0000", "code\u0000-1"]) {
      const res = await del(cookie, code);
      expect(res.status).toBe(404);
      expect(await res.json()).toEqual({ error: "not_found" });
    }
    expect(await isInviteUsable(db, "code-1")).toBe(true);
  });

  it("still revokes an invite whose code is 64 characters", async () => {
    const cookie = await userWithCookie(ADMIN_ID, "admin@example.com");
    const longest = "c".repeat(64);
    await db.insert(invite).values({ code: longest, label: "Longest", maxUses: 1 });
    expect((await del(cookie, longest)).status).toBe(200);
    expect(await isInviteUsable(db, longest)).toBe(false);
  });

  it("revokes the invite so it can no longer be used", async () => {
    const cookie = await userWithCookie(ADMIN_ID, "admin@example.com");
    expect(await isInviteUsable(db, "code-1")).toBe(true);
    const res = await del(cookie, "code-1");
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const revoked = inviteSchema.parse(await res.json());
    expect(revoked.code).toBe("code-1");
    expect(revoked.revokedAt).not.toBeNull();

    const [row] = await db.select().from(invite).where(eq(invite.code, "code-1"));
    expect(row?.revokedAt).not.toBeNull();
    expect(await isInviteUsable(db, "code-1")).toBe(false);
  });

  it("keeps the first revokedAt when an invite is revoked twice", async () => {
    const cookie = await userWithCookie(ADMIN_ID, "admin@example.com");
    const firstRevokedAt = new Date("2026-01-01T00:00:00Z");
    await db.update(invite).set({ revokedAt: firstRevokedAt }).where(eq(invite.code, "code-1"));
    const second = await del(cookie, "code-1");
    expect(second.status).toBe(200);
    expect(inviteSchema.parse(await second.json()).revokedAt).toBe(firstRevokedAt.toISOString());
  });
});
