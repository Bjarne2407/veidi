import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// Pages are static assets; no incremental cache until something needs ISR (plan 19).
export default defineCloudflareConfig({});
