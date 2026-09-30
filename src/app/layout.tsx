import "./globals.css";

import type { Metadata, Viewport } from "next";

import { schibsted } from "@/components/ui/font";

export const metadata: Metadata = {
  title: "Veidi",
  // Invite-only beta: see docs/plans/blocked.md (15) for tying this to signup_mode.
  robots: { index: false, follow: false },
  icons: { icon: "/icons/favicon-32.png", apple: "/icons/apple-touch-icon.png" },
  appleWebApp: {
    capable: true,
    title: "Veidi",
    statusBarStyle: "default",
    startupImage: ["/icons/splash.png"],
  },
};

// --paper (light) in globals.css, matches the manifest theme_color
export const viewport: Viewport = { themeColor: "#F5F6F2" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={schibsted.variable}>
      <body>{children}</body>
    </html>
  );
}
