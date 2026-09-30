import { describe, expectTypeOf, it } from "vitest";

import type { authClient } from "@/client/auth-client";

// The client plugins must mirror the server's, or the session the UI sees
// lacks the fields the server sends. Checked by `pnpm typecheck`.
describe("auth client", () => {
  it("knows the guest and admin fields the server puts on the user", () => {
    type ClientUser = typeof authClient.$Infer.Session.user;
    expectTypeOf<ClientUser>().toHaveProperty("isAnonymous");
    expectTypeOf<ClientUser>().toHaveProperty("role");
    expectTypeOf<ClientUser>().toHaveProperty("banned");
  });
});
