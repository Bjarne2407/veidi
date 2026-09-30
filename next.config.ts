// Validates the server env: dev and build stop with a readable list of what's missing.
import "./src/server/env";

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // CLAUDE.md is ours (plan 00, harness); don't let `next dev` generate one.
  agentRules: false,
  // pg loads pg-cloudflare only on workerd, which the trace misses (it keeps just
  // the Node stub), so OpenNext's Worker bundle can't resolve it. Plan 19 swaps in Neon.
  outputFileTracingIncludes: {
    "/api/**/*": ["./node_modules/.pnpm/pg-cloudflare@*/node_modules/pg-cloudflare/{dist,esm}/*"],
  },
};

export default nextConfig;
