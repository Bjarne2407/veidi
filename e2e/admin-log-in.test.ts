import { signInWithCode } from "./accounts";
import { ADMIN_EMAIL, createAdmin } from "./admin";
import { freshDatabase } from "./database";
import { expect, test } from "./fixtures";

test("an admin without a session who opens an admin page logs in and lands on the overview", async ({
  page,
}) => {
  await freshDatabase();
  await createAdmin();

  await page.goto("/admin/users");
  await expect(page).toHaveURL(/\/save\?mode=login&next=admin$/);
  await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();
  await page.waitForLoadState("networkidle");

  await signInWithCode(page, ADMIN_EMAIL);

  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
});
