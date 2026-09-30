import "./globals.css";

import type { Metadata } from "next";

import { schibsted } from "@/components/ui/font";

export const metadata: Metadata = {
  title: "Veidi",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={schibsted.variable}>
      <body>{children}</body>
    </html>
  );
}
