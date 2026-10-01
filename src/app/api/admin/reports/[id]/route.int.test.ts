import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { patchReportResponseSchema } from "@/contracts/api";
import {
  ADMIN_ID,
  adminRequest,
  expectGuardDenials,
  plainTextRequest,
  userWithCookie,
} from "@/server/admin/test-helpers";
import { setSignupMode } from "@/server/auth/test-helpers";
import { db } from "@/server/db/client";
import { report } from "@/server/db/schema";
import { resetDatabase } from "@/test/db";

import { PATCH } from "./route";

vi.mock("@/server/env", async (importActual) => {
  const actual = await importActual();
  return Object.assign({}, actual, {
    env: Object.assign({}, (actual as { env: object }).env, { ADMIN_USER_IDS: ["admin-user-id"] }),
  });
});

const UNKNOWN_ID = "00000000-0000-4000-8000-000000000000";

async function seedReport(): Promise<string> {
  await userWithCookie("reporter-id", "reporter@example.com");
  const [row] = await db
    .insert(report)
    .values({
      userId: "reporter-id",
      itemId: "c01-1-01",
      category: "estonian",
      note: "typo",
      context: { path: "/learn", appVersion: "abc" },
    })
    .returning({ id: report.id });
  if (!row) throw new Error("seed failed");
  return row.id;
}

function patch(cookie: string | undefined, id: string, body: unknown) {
  return PATCH(
    adminRequest("PATCH", `http://localhost:3000/api/admin/reports/${id}`, cookie, body),
    { params: Promise.resolve({ id }) },
  );
}

async function resolvedAtOf(id: string) {
  const [row] = await db.select().from(report).where(eq(report.id, id));
  return row?.resolvedAt ?? null;
}

describe("PATCH /api/admin/reports/[id]", () => {
  beforeEach(async () => {
    await resetDatabase();
    await setSignupMode("public");
  });

  it("rejects callers who are not a fresh admin", async () => {
    const id = await seedReport();
    await expectGuardDenials((cookie) => patch(cookie, id, { isResolved: true }));
    expect(await resolvedAtOf(id)).toBeNull();
  });

  it("answers 400 for a non-JSON content type and resolves nothing", async () => {
    const id = await seedReport();
    const cookie = await userWithCookie(ADMIN_ID, "admin@example.com");
    const req = plainTextRequest("PATCH", `http://localhost:3000/api/admin/reports/${id}`, cookie, {
      isResolved: true,
    });
    const res = await PATCH(req, { params: Promise.resolve({ id }) });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "bad_request" });
    expect(await resolvedAtOf(id)).toBeNull();
  });

  it("answers 400 for a bad body", async () => {
    const id = await seedReport();
    const cookie = await userWithCookie(ADMIN_ID, "admin@example.com");
    for (const body of [{}, { isResolved: "yes" }, { isResolved: true, extra: 1 }, "{nope"]) {
      const res = await patch(cookie, id, body);
      expect(res.status).toBe(400);
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(await res.json()).toEqual({ error: "bad_request" });
    }
    expect(await resolvedAtOf(id)).toBeNull();
  });

  it("answers 404 for an unknown or malformed id", async () => {
    const cookie = await userWithCookie(ADMIN_ID, "admin@example.com");
    for (const id of [UNKNOWN_ID, "not-a-uuid", "1"]) {
      const res = await patch(cookie, id, { isResolved: true });
      expect(res.status).toBe(404);
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(await res.json()).toEqual({ error: "not_found" });
    }
  });

  it("resolves and reopens a report", async () => {
    const id = await seedReport();
    const cookie = await userWithCookie(ADMIN_ID, "admin@example.com");

    const resolved = await patch(cookie, id, { isResolved: true });
    expect(resolved.status).toBe(200);
    expect(resolved.headers.get("cache-control")).toBe("no-store");
    const body = patchReportResponseSchema.parse(await resolved.json());
    expect(body.id).toBe(id);
    expect(body.resolvedAt).not.toBeNull();
    expect((await resolvedAtOf(id))?.toISOString()).toBe(body.resolvedAt);

    const reopened = patchReportResponseSchema.parse(
      await (await patch(cookie, id, { isResolved: false })).json(),
    );
    expect(reopened).toEqual({ id, resolvedAt: null });
    expect(await resolvedAtOf(id)).toBeNull();
  });

  it("keeps the first time when resolved twice", async () => {
    const id = await seedReport();
    const cookie = await userWithCookie(ADMIN_ID, "admin@example.com");
    const first = patchReportResponseSchema.parse(
      await (await patch(cookie, id, { isResolved: true })).json(),
    );
    await new Promise((resolve) => setTimeout(resolve, 20));
    const second = patchReportResponseSchema.parse(
      await (await patch(cookie, id, { isResolved: true })).json(),
    );
    expect(second.resolvedAt).toBe(first.resolvedAt);
    expect((await resolvedAtOf(id))?.toISOString()).toBe(first.resolvedAt);
  });
});
