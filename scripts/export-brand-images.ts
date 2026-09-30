// Exports the PWA icons, favicon and splash from the round 5 mockup.
// Build-time only: pnpm tsx scripts/export-brand-images.ts
import { mkdirSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { chromium } from "@playwright/test";

const root = path.resolve(import.meta.dirname, "..");
const mockup = pathToFileURL(path.join(root, "docs/design/mockups/round-5.html")).href;
const out = path.join(root, "public/icons");

const icons = [
  { file: "icon-192.png", index: 0, size: 192 },
  { file: "apple-touch-icon.png", index: 0, size: 180 },
  { file: "icon-512.png", index: 1, size: 512 },
  { file: "icon-maskable-512.png", index: 2, size: 512 },
  { file: "favicon-32.png", index: 3, size: 32 },
];

mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    deviceScaleFactor: 1,
    viewport: { width: 1400, height: 1000 },
  });
  await page.goto(mockup);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForSelector(".png svg");
  await page.addStyleTag({ content: ".png.maskable::after{display:none}" });

  for (const { file, index, size } of icons) {
    const el = page.locator(".icon-set .png").nth(index);
    await el.evaluate((node, px) => {
      if (!(node instanceof HTMLElement)) return;
      const s = node.style;
      s.width = `${px}px`;
      s.height = `${px}px`;
      s.position = "fixed";
      s.inset = "0 auto auto 0";
      s.zIndex = "99999";
      s.borderRadius = "0";
      s.boxShadow = "none";
    }, size);
    await el.screenshot({ path: path.join(out, file) });
  }

  // Splash: 430x932 CSS px at 3x (1290x2796, iPhone portrait). The design's
  // 120 px wide content is zoomed to the frame so proportions match the mockup.
  const big = await browser.newPage({
    deviceScaleFactor: 3,
    viewport: { width: 1400, height: 1000 },
  });
  await big.goto(mockup);
  await big.evaluate(() => document.fonts.ready);
  await big.waitForSelector(".splash svg");
  const splash = big.locator(".splash").first();
  await splash.evaluate((node) => {
    if (!(node instanceof HTMLElement)) return;
    const el = node;
    const s = el.style;
    s.width = "430px";
    s.height = "932px";
    s.position = "fixed";
    s.inset = "0 auto auto 0";
    s.zIndex = "99999";
    s.borderRadius = "0";
    s.boxShadow = "none";
    for (const child of Array.from(el.children)) {
      if (child instanceof HTMLElement) child.style.zoom = String(430 / 120);
    }
  });
  await splash.screenshot({ path: path.join(out, "splash.png") });

  // Link preview: the round 6 .og element at exactly 1200 px wide (630 tall
  // by its aspect ratio), no rounding or shadow.
  const og = await browser.newPage({
    deviceScaleFactor: 1,
    viewport: { width: 1400, height: 1000 },
  });
  await og.goto(path.join("file://", root, "docs/design/mockups/round-6.html"));
  await og.evaluate(() => document.fonts.ready);
  await og.waitForSelector(".og-big svg");
  const card = og.locator(".og-big").first();
  await card.evaluate((node) => {
    if (!(node instanceof HTMLElement)) return;
    const s = node.style;
    s.width = "1200px";
    s.height = "630px";
    s.position = "fixed";
    s.inset = "0 auto auto 0";
    s.zIndex = "99999";
    s.borderRadius = "0";
    s.boxShadow = "none";
  });
  await card.screenshot({ path: path.join(root, "public/og.png") });
} finally {
  await browser.close();
}
