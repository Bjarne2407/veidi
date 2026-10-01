import type { Metadata } from "next";
import Link from "next/link";

import { FooterLinks } from "@/components/footer/footer-links";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

// The centred column of round 5 .center-page; the link carries the accent Button classes.
export default function ClosedPage() {
  return (
    <main className="bg-paper text-ink mx-auto flex min-h-dvh w-full max-w-110 flex-col items-center justify-center gap-2 p-6 text-center">
      <h1 className="m-0 text-2xl leading-[1.1] font-bold tracking-[-0.02em] md:text-3xl">
        This is a closed beta
      </h1>
      <Link
        href="/save?mode=login"
        className="rounded-btn bg-brand text-brand-ink hover:bg-brand-hover mt-6 inline-flex min-h-11 w-full items-center justify-center px-5 py-[15px] text-base leading-[1.2] font-semibold transition-[transform,background-color] duration-(--dur-fast) ease-(--ease-out) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.98]"
      >
        Log in
      </Link>
      <div className="mt-4">
        <FooterLinks />
      </div>
    </main>
  );
}
