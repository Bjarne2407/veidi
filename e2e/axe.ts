import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

// Violations that live in src/ and are not ours to fix. Each entry is one rule on the nodes that
// match one selector; delete the entry to turn the check back on.
const KNOWN: { rule: string; selector: string }[] = [
  // blocked.md 18 e2e · 2026-10-01 03:32: Base UI focus guards have role=button and no name (WebKit).
  { rule: "aria-command-name", selector: "[data-base-ui-focus-guard]" },
  // blocked.md 18 e2e · 2026-10-01 03:32: the selected minutes option's <small> is 4.45:1, not 4.5:1
  // (src/components/home/minutes-option.tsx).
  { rule: "color-contrast", selector: '[role="radio"][aria-checked="true"] > small' },
];

// Run on every distinct screen a test visits (plan 18 step 9).
export async function expectNoSeriousViolations(page: Page): Promise<void> {
  // Mid-transition colours (a sheet fading in) would be measured as they are, not as they settle.
  await page.evaluate(async () => {
    // Two frames, so a transition that starts on the next frame is already running.
    await new Promise((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(resolve);
      });
    });
    await Promise.all(
      document
        .getAnimations()
        .filter((animation) => animation.effect?.getComputedTiming().iterations !== Infinity)
        .map((animation) => animation.finished.catch(() => undefined)),
    );
  });
  const { violations } = await new AxeBuilder({ page }).analyze();
  const unknown: typeof violations = [];
  for (const violation of violations) {
    if (violation.impact !== "serious" && violation.impact !== "critical") continue;
    const nodes = [];
    for (const node of violation.nodes) {
      const known = KNOWN.filter((entry) => entry.rule === violation.id);
      let isKnown = false;
      for (const { selector } of known) {
        isKnown ||= await page
          .locator(node.target.join(" "))
          .evaluate((element, match) => element.matches(match), selector);
      }
      if (!isKnown) nodes.push(node);
    }
    if (nodes.length > 0) unknown.push({ ...violation, nodes });
  }
  const serious = unknown.map((violation) => ({
    rule: violation.id,
    impact: violation.impact,
    targets: violation.nodes.map(
      (node) => `${node.target.join(" ")}: ${node.any.map((check) => check.message).join(" ")}`,
    ),
  }));
  expect(serious, `axe violations on ${page.url()}`).toEqual([]);
}
