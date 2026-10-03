import { beforeEach, describe, it, vi } from "vitest";

import * as statusModule from "@/server/admin/shell-status";
import { setSignupMode } from "@/server/auth/test-helpers";
import { resetDatabase } from "@/test/db";

import AdminLayout from "./layout";
import { callAs, expectAdminPageGuarded, expectFreshAdminServed } from "./test-helpers";

vi.mock("@/server/env", async (importActual) => {
  const actual = await importActual();
  return Object.assign({}, actual, {
    env: Object.assign({}, (actual as { env: object }).env, { ADMIN_USER_IDS: ["admin-user-id"] }),
  });
});
vi.mock("next/headers", async () => (await import("./test-helpers")).headersMock);
vi.mock("next/navigation", async () => (await import("./test-helpers")).navigationMock);

// Call through to the real query.
const spy = vi.spyOn(statusModule, "shellStatus");
const queries = () => spy.mock.calls.length;
const render = () => AdminLayout({ children: null } as Parameters<typeof AdminLayout>[0]);

describe("AdminLayout", () => {
  beforeEach(async () => {
    await resetDatabase();
    await setSignupMode("public");
    spy.mockClear();
    callAs(undefined);
  });

  it("runs no status query and renders no shell for a guest, a plain user, a signed-out caller or an admin signed in 13 hours ago", async () => {
    await expectAdminPageGuarded(render, queries);
  });

  it("renders the shell for a fresh admin and reads the status once", async () => {
    await expectFreshAdminServed(render, queries);
  });
});
