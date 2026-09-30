import { Penguin } from "@/components/kit/penguin";
import { Wordmark } from "@/components/kit/wordmark";

/** Round 5 not-found. The same layout can carry "Something went wrong" later. */
export function NotFound({ homeHref }: { homeHref: string }) {
  return (
    <div className="bg-paper text-ink flex min-h-dvh flex-col">
      <header className="py-2 pr-3 pl-4 md:px-6 md:py-4">
        <Wordmark />
      </header>
      <main className="mx-auto flex w-full max-w-110 flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
        <Penguin pose="neutral" size={120} className="size-30 md:size-40" />
        <div className="bg-paper-3 -mt-2.5 h-3.5 w-37.5 rounded-[50%]" />
        <h1 className="mt-4 mb-0 text-2xl leading-[1.1] font-bold tracking-[-0.02em] md:text-3xl">
          Seda lehte pole
        </h1>
        <p className="text-ink-2 m-0 md:text-lg md:leading-[1.45]">
          That means &quot;this page doesn&apos;t exist&quot;. The link may be old or mistyped.
        </p>
        <a
          href={homeHref}
          className="rounded-btn bg-brand text-brand-ink hover:bg-brand-hover mt-6 inline-flex min-h-11 w-full items-center justify-center px-5 py-[15px] text-base leading-[1.2] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Back to today
        </a>
      </main>
    </div>
  );
}
