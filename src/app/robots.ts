import type { MetadataRoute } from "next";

// Invite-only beta: see docs/plans/blocked.md (15) for tying this to signup_mode.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: "/" } };
}
