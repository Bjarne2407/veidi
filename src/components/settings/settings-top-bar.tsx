import Link from "next/link";

import { HomeIcon } from "@/components/home/home-icon";

/** Back link and title. Same bar on every width, centred to the column on larger screens. */
export function SettingsTopBar({ backHref }: { backHref: string }) {
  return (
    <header className="py-2 pr-3 pl-4 md:px-6 md:py-4">
      <div className="mx-auto flex w-full max-w-(--w-exercise) items-center gap-3">
        <Link
          href={backHref}
          aria-label="Back"
          className="text-ink-2 hover:bg-paper-2 grid size-11 flex-none place-items-center rounded-pill focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <HomeIcon name="back" />
        </Link>
        <h1 className="flex-1 text-left text-base font-bold">Settings</h1>
      </div>
    </header>
  );
}
