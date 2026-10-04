import type { Page } from "@playwright/test";

import { UNIT_TEST_SIZE } from "@/contracts/progress";

import { expectNoSeriousViolations } from "./axe";
import { freshDatabase } from "./database";
import { expect, test } from "./fixtures";
import { answerTestQuestion, currentStep } from "./session";

test.use({ viewport: { width: 375, height: 812 } });

const done = (page: Page, unit: number) =>
  page.getByRole("heading", { level: 1, name: `Unit ${String(unit)} done` });

test("a first visit tests out of unit 1, then leaves the test-out of unit 2, which stays open on Progress", async ({
  page,
}) => {
  await freshDatabase();

  // The first visit's link makes a guest and opens the unit 1 test-out intro.
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Tere!" })).toBeVisible();
  await page.getByRole("button", { name: "Test out of unit 1" }).click();
  await expect(page).toHaveURL(/\/session\?kind=test&unit=1&mode=out&intro=1/);
  await expect(page.getByText("Test out", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expectNoSeriousViolations(page);

  // The test: every answer right, the count in the top bar, then the result.
  await page.getByRole("button", { name: "Start the test" }).click();
  await expect(page.getByText("Unit 1 test", { exact: true })).toBeVisible();
  await expect(page.getByText(`0 of ${String(UNIT_TEST_SIZE)}`, { exact: true })).toBeVisible();
  await currentStep(page);
  await expectNoSeriousViolations(page);
  for (let asked = 1; asked <= UNIT_TEST_SIZE; asked++) {
    await expect(
      page.getByText(`${String(asked - 1)} of ${String(UNIT_TEST_SIZE)}`, { exact: true }),
    ).toBeVisible();
    await answerTestQuestion(page);
  }
  await expect(done(page, 1)).toBeVisible();
  await expect(
    page.getByText(`${String(UNIT_TEST_SIZE)} of ${String(UNIT_TEST_SIZE)}`, { exact: true }),
  ).toBeVisible();
  await expectNoSeriousViolations(page);

  // The next test-out is offered from the result; leaving it after two answers records nothing.
  await page.getByRole("button", { name: "Test out of unit 2" }).click();
  await expect(page).toHaveURL(/\/session\?kind=test&unit=2&mode=out&intro=1/);
  await page.getByRole("button", { name: "Start the test" }).click();
  await expect(page.getByText("Unit 2 test", { exact: true })).toBeVisible();
  await answerTestQuestion(page);
  await answerTestQuestion(page);
  await expect(page.getByText(`2 of ${String(UNIT_TEST_SIZE)}`, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "End session" }).click();
  await expect(page.getByRole("heading", { name: "End the session?" })).toBeVisible();
  await page.getByRole("button", { name: "End session" }).last().click();
  await expect(page).not.toHaveURL(/\/session/);

  // Progress: unit 1 passed, unit 2 still has its "Test out".
  await page.goto("/progress");
  await expect(page.getByText("Unit 1, passed", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Test out of unit 2", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Test out of unit 1", exact: true })).toHaveCount(0);
  await expectNoSeriousViolations(page);
});
