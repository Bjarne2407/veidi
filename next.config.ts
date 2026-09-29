import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // CLAUDE.md is ours (plan 00, harness); don't let `next dev` generate one.
  agentRules: false,
};

export default nextConfig;
