import { beforeEach, describe, expect, it, vi } from "vitest";

import { requireAdmin } from "@/server/auth/guard";
import { setSignupMode } from "@/server/auth/test-helpers";
import { resetDatabase } from "@/test/db";

import { ADMIN_SIGN_IN_MAX_AGE_MS, adminPageAccess, requireFreshAdmin } from "./guard";
import { ADMIN_REASON_HEADER, ADMIN_REASON_STALE_SIGN_IN } from "./guard-reasons";
import { ADMIN_ID, guestCookie, HOUR, userWithCookie } from "./test-helpers";

const NOW = new Date("2026-10-01T12:00:00Z");

vi.mock("@/server/env", async (importActual) => {
  const actual = await importActual();
  return Object.assign({}, actual, {
    env: Object.assign({}, (actual as { env: object }).env, { ADMIN_USER_IDS: ["admin-user-id"] }),
  });
});

function headersWith(cookie?: string) {
  return new Headers(cookie ? { cookie } : {});
}

function reqWith(cookie?: string) {
  return new Request("http://localhost:3000/api/admin/x", { headers: headersWith(cookie) });
}

// As a route handler calls it.
async function freshAdmin(req: Request, now: Date) {
  return requireFreshAdmin(req, await requireAdmin(req), now);
}

async function expectDenied(res: unknown, status: 401 | 403, error: string, reason?: string) {
  expect(res).toBeInstanceOf(Response);
  const response = res as Response;
  expect(response.status).toBe(status);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(response.headers.get(ADMIN_REASON_HEADER)).toBe(reason ?? null);
  expect(await response.json()).toEqual({ error });
}

describe("admin guards", () => {
  beforeEach(async () => {
    await resetDatabase();
    await setSignupMode("public");
  });

  it("answers 401 without a reason and sends the page to log in when there is no cookie", async () => {
    await expectDenied(await freshAdmin(reqWith(), NOW), 401, "unauthorized");
    expect(await adminPageAccess(headersWith(), NOW)).toBe("login");
  });

  it("answers 403 and hides the page from a guest", async () => {
    const cookie = await guestCookie();
    await expectDenied(await freshAdmin(reqWith(cookie), new Date()), 403, "forbidden");
    expect(await adminPageAccess(headersWith(cookie))).toBe("not_found");
  });

  it("answers 403 and hides the page from a signed-in user who is not an admin", async () => {
    const cookie = await userWithCookie("other-user-id", "other@example.com", 0, NOW);
    await expectDenied(await freshAdmin(reqWith(cookie), NOW), 403, "forbidden");
    expect(await adminPageAccess(headersWith(cookie), NOW)).toBe("not_found");
  });

  it("lets an admin with a sign-in from the last hour through", async () => {
    const cookie = await userWithCookie(ADMIN_ID, "admin@example.com", HOUR, NOW);
    expect(await freshAdmin(reqWith(cookie), NOW)).toMatchObject({ id: ADMIN_ID });
    expect(await adminPageAccess(headersWith(cookie), NOW)).toBe("ok");
  });

  it("still lets an admin through at exactly 12 hours", async () => {
    const cookie = await userWithCookie(
      ADMIN_ID,
      "admin@example.com",
      ADMIN_SIGN_IN_MAX_AGE_MS,
      NOW,
    );
    expect(await freshAdmin(reqWith(cookie), NOW)).toMatchObject({ id: ADMIN_ID });
    expect(await adminPageAccess(headersWith(cookie), NOW)).toBe("ok");
  });

  it("answers 401 with a stale sign-in reason for an admin who signed in 13 hours ago", async () => {
    const cookie = await userWithCookie(ADMIN_ID, "admin@example.com", 13 * HOUR, NOW);
    await expectDenied(
      await freshAdmin(reqWith(cookie), NOW),
      401,
      "unauthorized",
      ADMIN_REASON_STALE_SIGN_IN,
    );
  });

  it("refuses an admin whose sign-in is dated an hour in the future, on route and page", async () => {
    const cookie = await userWithCookie(ADMIN_ID, "admin@example.com", -HOUR, NOW);
    await expectDenied(
      await freshAdmin(reqWith(cookie), NOW),
      401,
      "unauthorized",
      ADMIN_REASON_STALE_SIGN_IN,
    );
    expect(await adminPageAccess(headersWith(cookie), NOW)).toBe("login");
  });

  it("allows for a few seconds of clock skew in a sign-in dated ahead", async () => {
    const cookie = await userWithCookie(ADMIN_ID, "admin@example.com", -30_000, NOW);
    expect(await freshAdmin(reqWith(cookie), NOW)).toMatchObject({ id: ADMIN_ID });
    expect(await adminPageAccess(headersWith(cookie), NOW)).toBe("ok");
  });

  it("sends an admin who signed in 13 hours ago to the log-in screen", async () => {
    const cookie = await userWithCookie(ADMIN_ID, "admin@example.com", 13 * HOUR, NOW);
    expect(await adminPageAccess(headersWith(cookie), NOW)).toBe("login");
  });
});
