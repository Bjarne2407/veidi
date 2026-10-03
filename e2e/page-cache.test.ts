import { expect, test } from "@playwright/test";

// Prerendered pages must come from OpenNext's cache interception, not the Worker's render path.
// If open-next.config.ts drops the static-assets cache, these answer without the HIT header.
for (const path of ["/", "/progress", "/impressum", "/privacy", "/settings", "/session"]) {
  test(`${path} is served from the page cache with its CSP header`, async ({ request }) => {
    const response = await request.get(path);
    expect(response.status()).toBe(200);
    expect(response.headers()["x-opennext-cache"]).toBe("HIT");
    expect(response.headers()["content-security-policy"]).toBeTruthy();
  });
}

test("an API route is not served from the page cache", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.status()).toBe(200);
  expect(response.headers()["x-opennext-cache"]).toBeUndefined();
});
