import { beforeEach, describe, expect, it } from "vitest";

import { budgetAllKey } from "@/server/auth/send-budget";
import { setSignupMode } from "@/server/auth/test-helpers";
import { db } from "@/server/db/client";
import { appSettings, rateLimit, report } from "@/server/db/schema";
import { resetDatabase } from "@/test/db";

import { shellStatus } from "./shell-status";
import { userWithCookie } from "./test-helpers";

const now = new Date(Date.UTC(2026, 9, 3, 12));
const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
const base = {
  userId: "reporter-id",
  category: "bug",
  note: "n",
  context: { path: "/", appVersion: "v1" },
} as const;

describe("shellStatus", () => {
  beforeEach(async () => {
    await resetDatabase();
    await setSignupMode("public");
    await userWithCookie("reporter-id", "reporter@example.com");
    // No settings row, like a fresh install.
    await db.delete(appSettings);
  });

  it("returns zero groups, zero mail and mode invite on an empty database", async () => {
    expect(await shellStatus(now)).toEqual({ openReportGroups: 0, mode: "invite", mailToday: 0 });
  });

  it("counts open reports once per item and one each without an item", async () => {
    await db.insert(report).values([
      { ...base, itemId: "a" },
      { ...base, itemId: "a" },
      { ...base, itemId: null },
    ]);
    expect((await shellStatus(now)).openReportGroups).toBe(2);
  });

  it("does not count a resolved report", async () => {
    await db.insert(report).values([
      { ...base, itemId: "a", resolvedAt: now },
      { ...base, itemId: null, resolvedAt: now },
      { ...base, itemId: "b" },
    ]);
    expect((await shellStatus(now)).openReportGroups).toBe(1);
  });

  it("reads today's mail count and ignores yesterday's row", async () => {
    await db.insert(rateLimit).values([
      { id: "today", key: budgetAllKey(now.getTime()), count: 7, lastRequest: 0 },
      { id: "yesterday", key: budgetAllKey(yesterday.getTime()), count: 99, lastRequest: 0 },
    ]);
    expect((await shellStatus(now)).mailToday).toBe(7);
  });

  it("reports the sign-up mode invite and public", async () => {
    await setSignupMode("invite");
    expect((await shellStatus(now)).mode).toBe("invite");
    await setSignupMode("public");
    expect((await shellStatus(now)).mode).toBe("public");
  });
});
