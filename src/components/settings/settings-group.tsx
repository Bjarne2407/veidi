import type { ReactNode } from "react";

/** Round 5 `.sec-title` plus `.set-group`: rows on a paper-2 surface, split by paper rules. */
export function SettingsGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <h2 className="mt-4 mb-0 text-left text-base font-bold first:mt-0">{title}</h2>
      <div className="bg-paper-2 [&>*+*]:border-paper overflow-hidden rounded-md [&>*+*]:border-t-2">
        {children}
      </div>
    </>
  );
}
