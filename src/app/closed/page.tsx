import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

// Layout as the round 5 not-found screen; the link carries the primary Button classes.
export default function ClosedPage() {
  return (
    <main className="bg-paper text-ink mx-auto flex min-h-dvh w-full max-w-110 flex-col items-center justify-center gap-6 p-6 text-center">
      <h1 className="m-0 text-2xl leading-[1.1] font-bold tracking-[-0.02em] md:text-3xl">
        This is a closed beta
      </h1>
      <Link
        href="/save"
        className="rounded-btn bg-ink text-paper hover:bg-ink-hover inline-flex min-h-11 w-full items-center justify-center px-5 py-[15px] text-base leading-[1.2] font-semibold transition-[transform,background-color] duration-(--dur-fast) ease-(--ease-out) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.98]"
      >
        Log in
      </Link>
    </main>
  );
}
