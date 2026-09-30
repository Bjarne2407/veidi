import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function ClosedPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-paper px-5 py-8 text-center">
      <h1 className="text-3xl font-semibold text-ink">This is a closed beta</h1>
      <Link
        href="/save"
        className="inline-flex min-h-11 items-center justify-center rounded-btn bg-ink px-5 py-[15px] text-base leading-[1.2] font-semibold text-paper hover:bg-ink-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        Log in
      </Link>
    </main>
  );
}
