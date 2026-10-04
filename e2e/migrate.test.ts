// Setup project: the database is migrated once before any browser project runs.
import { setup } from "@/test/migrate";

import { test } from "./fixtures";

test("the database is at the latest migration", async () => {
  await setup();
});
