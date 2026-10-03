import { beforeEach, describe, expect, it, vi } from "vitest";

import * as analytics from "@/server/admin/analytics";
import * as contentQuality from "@/server/admin/content-quality";
import * as overviewDaily from "@/server/admin/overview-daily";
import * as overviewPeople from "@/server/admin/overview-people";
import * as overviewSessions from "@/server/admin/overview-sessions";
import * as reports from "@/server/admin/reports";
import { setSignupMode } from "@/server/auth/test-helpers";
import { resetDatabase } from "@/test/db";

import AdminOverviewPage from "./page";
import { callAs, expectAdminPageGuarded, expectFreshAdminServed } from "./test-helpers";

vi.mock("@/server/env", async (importActual) => {
  const actual = await importActual();
  return Object.assign({}, actual, {
    env: Object.assign({}, (actual as { env: object }).env, { ADMIN_USER_IDS: ["admin-user-id"] }),
  });
});
vi.mock("next/headers", async () => (await import("./test-helpers")).headersMock);
vi.mock("next/navigation", async () => (await import("./test-helpers")).navigationMock);

// Call through to the real queries.
const spies = [
  vi.spyOn(overviewDaily, "dailyOverview"),
  vi.spyOn(overviewPeople, "peopleOverview"),
  vi.spyOn(analytics, "analyticsFunnel"),
  vi.spyOn(overviewSessions, "practiceHours"),
  vi.spyOn(contentQuality, "lessonStarts"),
  vi.spyOn(contentQuality, "phraseErrorRates"),
  vi.spyOn(overviewSessions, "latestSessions"),
  vi.spyOn(reports, "listReports"),
  vi.spyOn(overviewPeople, "newestInvites"),
];
const allQueries = () => spies.reduce((sum, spy) => sum + spy.mock.calls.length, 0);

describe("AdminOverviewPage", () => {
  beforeEach(async () => {
    await resetDatabase();
    await setSignupMode("public");
    for (const spy of spies) spy.mockClear();
    callAs(undefined);
  });

  it("returns no data to a guest, a plain user, a signed-out caller or an admin signed in 13 hours ago", async () => {
    await expectAdminPageGuarded(() => AdminOverviewPage(), allQueries);
  });

  it("serves a fresh admin and runs each query once", async () => {
    await expectFreshAdminServed(
      () => AdminOverviewPage(),
      () => spies[0]?.mock.calls.length ?? 0,
    );
    for (const spy of spies) expect(spy).toHaveBeenCalledTimes(1);
  });
});
