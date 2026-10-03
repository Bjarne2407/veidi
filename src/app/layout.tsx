import "./globals.css";

import type { Metadata, Viewport } from "next";

import { schibsted } from "@/components/ui/font";

const title = "Veidi: a little Estonian, every day";
const description = "Free. A few minutes a day. No sign-up to start.";

export const metadata: Metadata = {
  metadataBase: new URL("https://veidi.app"),
  title: "Veidi",
  description,
  openGraph: {
    title,
    description,
    url: "/",
    siteName: "Veidi",
    type: "website",
    images: [
      {
        url: "/og.png",
        width: 1200,
        height: 630,
        alt: "Veidi: a little Estonian, every day. Made in Tartu.",
      },
    ],
  },
  twitter: { card: "summary_large_image", title, description, images: ["/og.png"] },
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

// --paper (light) in globals.css, matches the manifest theme_color.
// resizes-content: on Android the on-screen keyboard shrinks the layout, so the session shell
// scrolls instead of the keyboard covering it.
export const viewport: Viewport = { themeColor: "#F5F6F2", interactiveWidget: "resizes-content" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={schibsted.variable}>
      <body>{children}</body>
    </html>
  );
}
