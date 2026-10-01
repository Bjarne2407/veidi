import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

// Validates the server env: dev and build stop with a readable list of what's missing.
import { env, type ServerEnv } from "./src/server/env";

type DeployEnv = ServerEnv["DEPLOY_ENV"];

function contentSecurityPolicy(phase: string, deployEnv: DeployEnv): string {
  // React needs eval for its debugging in `next dev`, and nowhere else.
  const devEval = phase === PHASE_DEVELOPMENT_SERVER ? " 'unsafe-eval'" : "";
  const directives = [
    "default-src 'self'",
    // 'unsafe-inline' on purpose: Next's inline bootstrap needs it or a nonce, and a nonce makes every static page dynamic.
    `script-src 'self' 'unsafe-inline'${devEval}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self'",
    "media-src 'self'",
    "manifest-src 'self'",
    "worker-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ];
  if (deployEnv === "production") directives.push("upgrade-insecure-requests");
  return directives.join("; ");
}

function securityHeaders(phase: string, deployEnv: DeployEnv): { key: string; value: string }[] {
  const headers = [
    { key: "Content-Security-Policy", value: contentSecurityPolicy(phase, deployEnv) },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
    // Only what the app never asks for. Autoplay and the clipboard stay on: lessons and the admin use them.
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
    },
  ];
  // Production only: a browser that saw HSTS on the https://localhost preview
  // would refuse the http://localhost:3000 dev server.
  if (deployEnv === "production") {
    headers.push({
      key: "Strict-Transport-Security",
      value: "max-age=63072000; includeSubDomains",
    });
  }
  return headers;
}

/** The config for a Next phase and a deploy env. `headers()` runs at build time. */
export function configFor(phase: string, deployEnv: DeployEnv): NextConfig {
  return {
    // CLAUDE.md is ours (plan 00, harness); don't let `next dev` generate one.
    agentRules: false,
    // pg loads pg-cloudflare only on workerd, which the trace misses (it keeps just
    // the Node stub), so OpenNext's Worker bundle can't resolve it. Plan 19 swaps in Neon.
    outputFileTracingIncludes: {
      "/api/**/*": ["./node_modules/.pnpm/pg-cloudflare@*/node_modules/pg-cloudflare/{dist,esm}/*"],
    },
    poweredByHeader: false,
    headers: () => [
      { source: "/:path*", headers: securityHeaders(phase, deployEnv) },
      // Better Auth's sign-in answers carry a session token and no Cache-Control of their own.
      { source: "/api/:path*", headers: [{ key: "Cache-Control", value: "no-store" }] },
    ],
  };
}

export default function nextConfig(phase: string): NextConfig {
  return configFor(phase, env.DEPLOY_ENV);
}
