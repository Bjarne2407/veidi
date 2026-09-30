import "./globals.css";

import type { Metadata } from "next";

import { schibsted } from "@/components/ui/font";

// Invite-only beta: see docs/plans/blocked.md (15) for tying this to signup_mode.
export const metadata: Metadata = { title: "Veidi", robots: { index: false, follow: false } };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={schibsted.variable}>
      <body>{children}</body>
    </html>
  );
}
