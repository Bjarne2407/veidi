import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

// Prerendered pages are served from the build's static-assets cache, read-only (no ISR).
// Interception is needed on 1.20.7: Next 16.3.8 looks pages up under its new route-cache key,
// which the bundled @opennextjs/aws does not write, so the cache alone misses. Interception
// answers in OpenNext's routing layer with the key the build writes. 1.20.8 fixes the key.
export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
  enableCacheInterception: true,
});
