import { beforeEach, describe, it, vi } from "vitest";

import * as queryModule from "@/server/admin/analytics";
import { setSignupMode } from "@/server/auth/test-helpers";
import { resetDatabase } from "@/test/db";

import { expectAdminPageGuarded, expectFreshAdminServed } from "../test-helpers";
import AdminAnalyticsPage from "./page";

vi.mock("@/server/env", async (importActual) => {
  const actual = await importActual();
  return Object.assign({}, actual, {
    env: Object.assign({}, (actual as { env: object }).env, { ADMIN_USER_IDS: ["admin-user-id"] }),
  });
});
vi.mock("next/headers", async () => (await import("../test-helpers")).headersMock);
vi.mock("next/navigation", async () => (await import("../test-helpers")).navigationMock);

// Calls through to the real query.
const spy = vi.spyOn(queryModule, "analyticsTiles");
const queries = () => spy.mock.calls.length;

describe("AdminAnalyticsPage", () => {
  beforeEach(async () => {
    await resetDatabase();
    await setSignupMode("public");
    spy.mockClear();
  });

  it("returns no data to a guest, a plain user, a signed-out caller or an admin signed in 13 hours ago", async () => {
    await expectAdminPageGuarded(() => AdminAnalyticsPage(), queries);
  });

  it("serves a fresh admin and runs its query", async () => {
    await expectFreshAdminServed(() => AdminAnalyticsPage(), queries);
  });
});
