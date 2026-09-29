// Validates the server env: dev and build stop with a readable list of what's missing.
import "./src/server/env";

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // CLAUDE.md is ours (plan 00, harness); don't let `next dev` generate one.
  agentRules: false,
};

export default nextConfig;
