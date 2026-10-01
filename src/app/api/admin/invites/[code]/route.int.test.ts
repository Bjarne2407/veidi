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
  return DELETE(adminRequest("DELETE", `http://localhost:3000/api/admin/invites/${code}`, cookie), {
    params: Promise.resolve({ code }),
  });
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
