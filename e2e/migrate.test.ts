// Setup project: the database is migrated once before any browser project runs.
import { test } from "@playwright/test";

import { setup } from "@/test/migrate";

test("the database is at the latest migration", async () => {
  await setup();
});
