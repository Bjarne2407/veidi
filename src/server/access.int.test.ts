import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { consumeInvite, getSignupMode, isInviteUsable } from "@/server/access";
import { db } from "@/server/db/client";
import { appSettings, invite } from "@/server/db/schema";
import { resetDatabase } from "@/test/db";

async function usesOf(code: string) {
  const [row] = await db.select({ uses: invite.uses }).from(invite).where(eq(invite.code, code));
  return row?.uses;
}

describe("getSignupMode", () => {
  beforeEach(resetDatabase);

  it("is invite when the row is missing", async () => {
    expect(await getSignupMode(db)).toBe("invite");
  });

  it("is invite when the row holds an unknown value", async () => {
    await db.insert(appSettings).values({ key: "signup_mode", value: "open-sesame" });
    expect(await getSignupMode(db)).toBe("invite");
  });

  it("follows the row on the next call without caching", async () => {
    await db.insert(appSettings).values({ key: "signup_mode", value: "public" });
    expect(await getSignupMode(db)).toBe("public");
    await db.update(appSettings).set({ value: "invite" }).where(eq(appSettings.key, "signup_mode"));
    expect(await getSignupMode(db)).toBe("invite");
  });
});

describe("consumeInvite", () => {
  beforeEach(resetDatabase);

  it("consumes a valid invite and counts the use", async () => {
    await db.insert(invite).values({ code: "ok", label: "test" });
    expect(await consumeInvite(db, "ok")).toBe(true);
    expect(await usesOf("ok")).toBe(1);
  });

  it("refuses an unknown code", async () => {
    expect(await consumeInvite(db, "nope")).toBe(false);
  });

  it("refuses a revoked invite and leaves uses untouched", async () => {
    await db.insert(invite).values({ code: "revoked", label: "test", revokedAt: new Date() });
    expect(await consumeInvite(db, "revoked")).toBe(false);
    expect(await usesOf("revoked")).toBe(0);
  });

  it("refuses a used-up invite", async () => {
    await db.insert(invite).values({ code: "spent", label: "test", maxUses: 2, uses: 2 });
    expect(await consumeInvite(db, "spent")).toBe(false);
    expect(await usesOf("spent")).toBe(2);
  });

  it("allows a multi-use invite exactly max_uses times", async () => {
    await db.insert(invite).values({ code: "multi", label: "test", maxUses: 2 });
    expect(await consumeInvite(db, "multi")).toBe(true);
    expect(await consumeInvite(db, "multi")).toBe(true);
    expect(await consumeInvite(db, "multi")).toBe(false);
    expect(await usesOf("multi")).toBe(2);
  });

  it("lets exactly one of two parallel sign-ups win a single-use invite", async () => {
    await db.insert(invite).values({ code: "single", label: "test" });
    const results = await Promise.all([
      db.transaction((tx) => consumeInvite(tx, "single")),
      db.transaction((tx) => consumeInvite(tx, "single")),
    ]);
    expect(results.filter(Boolean)).toHaveLength(1);
    expect(await usesOf("single")).toBe(1);
  });

  it("rolls the use back when the surrounding transaction rolls back", async () => {
    await db.insert(invite).values({ code: "rb", label: "test" });
    await expect(
      db.transaction(async (tx) => {
        expect(await consumeInvite(tx, "rb")).toBe(true);
        throw new Error("user insert failed");
      }),
    ).rejects.toThrow("user insert failed");
    expect(await usesOf("rb")).toBe(0);
  });
});

describe("isInviteUsable", () => {
  beforeEach(resetDatabase);

  it("accepts a valid invite without consuming it", async () => {
    await db.insert(invite).values({ code: "ok", label: "test" });
    expect(await isInviteUsable(db, "ok")).toBe(true);
    expect(await usesOf("ok")).toBe(0);
  });

  it("refuses an unknown code", async () => {
    expect(await isInviteUsable(db, "nope")).toBe(false);
  });

  it("refuses a revoked invite", async () => {
    await db.insert(invite).values({ code: "revoked", label: "test", revokedAt: new Date() });
    expect(await isInviteUsable(db, "revoked")).toBe(false);
  });

  it("refuses a used-up invite", async () => {
    await db.insert(invite).values({ code: "spent", label: "test", maxUses: 1, uses: 1 });
    expect(await isInviteUsable(db, "spent")).toBe(false);
  });
});
