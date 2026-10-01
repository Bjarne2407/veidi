import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { db } from "@/server/db/client";
import { invite, user } from "@/server/db/schema";
import { resetDatabase } from "@/test/db";

import { listInvitesWithMembers } from "./access";

function member(id: string, email: string, inviteCode: string, createdAt: string, guest = false) {
  return { id, name: id, email, inviteCode, isAnonymous: guest, createdAt: new Date(createdAt) };
}

describe("listInvitesWithMembers", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("lists invites newest first with who joined through each", async () => {
    await db.insert(invite).values([
      {
        code: "old",
        label: "Old",
        maxUses: 5,
        uses: 2,
        createdAt: new Date("2026-09-01T00:00:00Z"),
      },
      { code: "new", label: "New", createdAt: new Date("2026-09-20T00:00:00Z") },
      { code: "empty", label: "Empty", createdAt: new Date("2026-09-10T00:00:00Z") },
    ]);
    await db
      .insert(user)
      .values([
        member("u2", "later@example.com", "old", "2026-09-05T00:00:00Z"),
        member("u1", "first@example.com", "old", "2026-09-03T00:00:00Z"),
        member("g1", "temp-123@guest.invalid", "old", "2026-09-04T00:00:00Z", true),
        member("u3", "new@example.com", "new", "2026-09-21T00:00:00Z"),
        { id: "u4", name: "u4", email: "nobody@example.com" },
      ]);

    const list = await listInvitesWithMembers();
    expect(list.map((i) => i.code)).toEqual(["new", "empty", "old"]);
    expect(list.find((i) => i.code === "empty")?.members).toEqual([]);
    expect(list.find((i) => i.code === "new")?.members).toEqual([
      { id: "u3", email: "new@example.com", joinedAt: "2026-09-21T00:00:00.000Z" },
    ]);
    const old = list.find((i) => i.code === "old");
    expect(old).toMatchObject({ label: "Old", maxUses: 5, uses: 2, revokedAt: null });
    expect(old?.members).toEqual([
      { id: "u1", email: "first@example.com", joinedAt: "2026-09-03T00:00:00.000Z" },
      { id: "g1", email: null, joinedAt: "2026-09-04T00:00:00.000Z" },
      { id: "u2", email: "later@example.com", joinedAt: "2026-09-05T00:00:00.000Z" },
    ]);
  });

  it("gives two guests who joined in the same millisecond their own ids", async () => {
    await db.insert(invite).values({ code: "c", label: "C" });
    await db
      .insert(user)
      .values([
        member("g2", "temp-2@guest.invalid", "c", "2026-09-04T00:00:00Z", true),
        member("g1", "temp-1@guest.invalid", "c", "2026-09-04T00:00:00Z", true),
      ]);
    const [row] = await listInvitesWithMembers();
    expect(row?.members.map((m) => m.id)).toEqual(["g1", "g2"]);
  });

  it("keeps a revoked invite in the list with its revoked time", async () => {
    await db.insert(invite).values({ code: "gone", label: "Gone" });
    await db
      .update(invite)
      .set({ revokedAt: new Date("2026-09-30T00:00:00Z") })
      .where(eq(invite.code, "gone"));
    const [row] = await listInvitesWithMembers();
    expect(row?.revokedAt).toBe("2026-09-30T00:00:00.000Z");
  });
});
