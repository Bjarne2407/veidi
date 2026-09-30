import type { ReactNode } from "react";

export function PrivacySection({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="mt-10 flex flex-col gap-3">
      <h2 id={id} className="scroll-mt-6 text-xl font-semibold text-ink">
        {title}
      </h2>
      {children}
    </section>
  );
}
