import { beforeEach, describe, expect, it, vi } from "vitest";

import * as queryModule from "@/server/admin/content-quality";
import { setSignupMode } from "@/server/auth/test-helpers";
import { resetDatabase } from "@/test/db";

import { expectAdminPageGuarded, expectFreshAdminServed } from "../test-helpers";
import AdminContentPage from "./page";

vi.mock("@/server/env", async (importActual) => {
  const actual = await importActual();
  return Object.assign({}, actual, {
    env: Object.assign({}, (actual as { env: object }).env, { ADMIN_USER_IDS: ["admin-user-id"] }),
  });
});
vi.mock("next/headers", async () => (await import("../test-helpers")).headersMock);
vi.mock("next/navigation", async () => (await import("../test-helpers")).navigationMock);

// Call through to the real queries.
const ratesSpy = vi.spyOn(queryModule, "phraseErrorRates");
const startsSpy = vi.spyOn(queryModule, "lessonStarts");
const queries = () => ratesSpy.mock.calls.length;
const allQueries = () => queries() + startsSpy.mock.calls.length;

describe("AdminContentPage", () => {
  beforeEach(async () => {
    await resetDatabase();
    await setSignupMode("public");
    ratesSpy.mockClear();
    startsSpy.mockClear();
  });

  it("returns no data to a guest, a plain user, a signed-out caller or an admin signed in 13 hours ago", async () => {
    await expectAdminPageGuarded(() => AdminContentPage(), allQueries);
  });

  it("serves a fresh admin and runs each query once", async () => {
    await expectFreshAdminServed(() => AdminContentPage(), queries);
    expect(startsSpy).toHaveBeenCalledTimes(1);
  });
});
