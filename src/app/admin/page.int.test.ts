import { beforeEach, describe, it, vi } from "vitest";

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

// The placeholder has no query: count renders that got through instead.
let rendered = 0;
const render = async () => {
  const page = await AdminOverviewPage();
  rendered += 1;
  return page;
};

describe("AdminOverviewPage", () => {
  beforeEach(async () => {
    await resetDatabase();
    await setSignupMode("public");
    rendered = 0;
    callAs(undefined);
  });

  it("renders nothing for a guest, a plain user, a signed-out caller or an admin signed in 13 hours ago", async () => {
    await expectAdminPageGuarded(render, () => rendered);
  });

  it("renders for a fresh admin", async () => {
    await expectFreshAdminServed(render, () => rendered);
  });
});
