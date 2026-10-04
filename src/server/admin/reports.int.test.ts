import { beforeEach, describe, expect, it } from "vitest";

import { setSignupMode } from "@/server/auth/test-helpers";
import { db } from "@/server/db/client";
import { invite, report, user } from "@/server/db/schema";
import { resetDatabase } from "@/test/db";

import { listReports } from "./reports";
import { userWithCookie } from "./test-helpers";

const at = (day: number) => new Date(Date.UTC(2026, 0, day));

describe("listReports", () => {
  beforeEach(async () => {
    await resetDatabase();
    await setSignupMode("public");
    await userWithCookie("reporter-id", "reporter@example.com");
  });

  it("lists open reports first, newest first, then resolved ones newest first", async () => {
    const base = {
      userId: "reporter-id",
      category: "bug",
      context: { path: "/", appVersion: "v1" },
    } as const;
    await db.insert(report).values([
      { ...base, note: "open-old", createdAt: at(1) },
      { ...base, note: "resolved-newest", createdAt: at(5), resolvedAt: at(6) },
      { ...base, note: "open-new", createdAt: at(4) },
      { ...base, note: "resolved-old", createdAt: at(2), resolvedAt: at(3) },
    ]);

    const rows = await listReports();
    expect(rows.map((r) => r.note)).toEqual([
      "open-new",
      "open-old",
      "resolved-newest",
      "resolved-old",
    ]);
    expect(rows[0]).toMatchObject({
      itemId: null,
      category: "bug",
      context: { path: "/", appVersion: "v1" },
      createdAt: at(4).toISOString(),
      resolvedAt: null,
    });
    expect(rows[2]?.resolvedAt).toBe(at(6).toISOString());
  });

  const base = { category: "bug", context: { path: "/", appVersion: "v1" } } as const;

  it("returns the email and no invite label for a saved reporter without an invite", async () => {
    await db.insert(report).values({ ...base, userId: "reporter-id", note: "n" });
    expect((await listReports())[0]?.reporter).toEqual({
      email: "reporter@example.com",
      inviteLabel: null,
    });
  });

  it("returns the invite label and no email for a guest with an invite", async () => {
    await db.insert(invite).values({ code: "code-1", label: "Anna from work" });
    await db.insert(user).values({
      id: "guest-1",
      name: "Guest",
      email: "guest-1@example.com",
      isAnonymous: true,
      inviteCode: "code-1",
    });
    await db.insert(report).values({ ...base, userId: "guest-1", note: "n" });
    expect((await listReports())[0]?.reporter).toEqual({
      email: null,
      inviteLabel: "Anna from work",
    });
  });

  it("returns no email and no label for a guest without an invite", async () => {
    await db.insert(user).values({
      id: "guest-2",
      name: "Guest",
      email: "guest-2@example.com",
      isAnonymous: true,
    });
    await db.insert(report).values({ ...base, userId: "guest-2", note: "n" });
    expect((await listReports())[0]?.reporter).toEqual({ email: null, inviteLabel: null });
  });
});
