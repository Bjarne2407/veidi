// Shared setup for the admin page and layout integration tests. A test file wires the
// mocks itself (vi.mock is per file):
//   vi.mock("next/headers", async () => (await import("./test-helpers")).headersMock);
//   vi.mock("next/navigation", async () => (await import("./test-helpers")).navigationMock);
// and mocks ADMIN_USER_IDS like the other admin tests, with ADMIN_ID.
import { expect } from "vitest";

import { ADMIN_ID, guestCookie, HOUR, userWithCookie } from "@/server/admin/test-helpers";

export const REDIRECT_TO_LOGIN = "NEXT_REDIRECT /save?mode=login&next=admin";
export const NOT_FOUND = "NEXT_NOT_FOUND";

// The cookie header of the caller the next page render sees.
const caller: { cookie: string | undefined } = { cookie: undefined };

export const headersMock = {
  headers: () => Promise.resolve(new Headers(caller.cookie ? { cookie: caller.cookie } : {})),
};

// Throw like Next's redirect() and notFound() do, so the render stops there.
export const navigationMock = {
  redirect: (to: string): never => {
    throw new Error(`NEXT_REDIRECT ${to}`);
  },
  notFound: (): never => {
    throw new Error(NOT_FOUND);
  },
};

export function callAs(cookie: string | undefined) {
  caller.cookie = cookie;
}

// The four callers an admin page refuses, and the fresh admin it serves. `queries` is
// how many times the page's data query has run since the test started.
export async function expectAdminPageGuarded(
  render: () => Promise<unknown>,
  queries: () => number,
) {
  const denied: [string | undefined, string][] = [
    [undefined, REDIRECT_TO_LOGIN],
    [await userWithCookie("plain-user-id", "plain@example.com"), NOT_FOUND],
    [await guestCookie(), NOT_FOUND],
    [await userWithCookie(ADMIN_ID, "admin@example.com", 13 * HOUR), REDIRECT_TO_LOGIN],
  ];
  for (const [cookie, error] of denied) {
    callAs(cookie);
    await expect(render()).rejects.toThrow(error);
    expect(queries()).toBe(0);
  }
}

export async function expectFreshAdminServed(
  render: () => Promise<unknown>,
  queries: () => number,
) {
  callAs(await userWithCookie(ADMIN_ID, "admin@example.com", HOUR));
  await expect(render()).resolves.toBeDefined();
  expect(queries()).toBe(1);
}
