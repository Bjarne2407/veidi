import { beforeEach, describe, expect, it, vi } from "vitest";

import * as queryModule from "@/server/admin/content-quality";
import { ADMIN_ID, HOUR, userWithCookie } from "@/server/admin/test-helpers";
import { setSignupMode } from "@/server/auth/test-helpers";
import { resetDatabase } from "@/test/db";

import { callAs, expectAdminPageGuarded, expectFreshAdminServed } from "../test-helpers";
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
const modesSpy = vi.spyOn(queryModule, "modeErrorRates");
const kindsSpy = vi.spyOn(queryModule, "reportsByCategory");
const noParams = { searchParams: Promise.resolve({}) };
const withRange = (range: string | string[]) => ({ searchParams: Promise.resolve({ range }) });
const queries = () => ratesSpy.mock.calls.length;
const allQueries = () =>
  queries() + startsSpy.mock.calls.length + modesSpy.mock.calls.length + kindsSpy.mock.calls.length;

describe("AdminContentPage", () => {
  beforeEach(async () => {
    await resetDatabase();
    await setSignupMode("public");
    ratesSpy.mockClear();
    startsSpy.mockClear();
    modesSpy.mockClear();
    kindsSpy.mockClear();
  });

  it("returns no data to a guest, a plain user, a signed-out caller or an admin signed in 13 hours ago", async () => {
    await expectAdminPageGuarded(() => AdminContentPage(noParams), allQueries);
  });

  it("serves a fresh admin and runs each query once", async () => {
    await expectFreshAdminServed(() => AdminContentPage(noParams), queries);
    expect(startsSpy).toHaveBeenCalledTimes(1);
    expect(modesSpy).toHaveBeenCalledTimes(1);
    expect(kindsSpy).toHaveBeenCalledTimes(1);
  });

  it("asks for all time with ?range=all", async () => {
    callAs(await userWithCookie(ADMIN_ID, "admin@example.com", HOUR));
    await AdminContentPage(withRange("all"));
    expect(ratesSpy.mock.calls[0]?.[1]).toBe("all");
  });

  it.each([["week"], [["all", "all"]], [""]])(
    "falls back to 30 days for range %j",
    async (range) => {
      callAs(await userWithCookie(ADMIN_ID, "admin@example.com", HOUR));
      await AdminContentPage(withRange(range));
      expect(ratesSpy.mock.calls[0]?.[1]).toBe("30d");
    },
  );

  it("asks for 30 days when there is no range", async () => {
    callAs(await userWithCookie(ADMIN_ID, "admin@example.com", HOUR));
    await AdminContentPage(noParams);
    expect(ratesSpy.mock.calls[0]?.[1]).toBe("30d");
  });
});
