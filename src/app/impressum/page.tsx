import type { Metadata } from "next";
import Link from "next/link";

import { env } from "@/server/env";

export const metadata: Metadata = {
  title: "Impressum",
};

export default function ImpressumPage() {
  const name = env.OPERATOR_NAME ?? "{{OPERATOR_NAME}}";
  const address = env.OPERATOR_ADDRESS ?? "{{OPERATOR_ADDRESS}}";
  const email = env.CONTACT_EMAIL ?? "{{CONTACT_EMAIL}}";
  return (
    <main className="min-h-screen bg-paper px-5 py-8 text-ink-2">
      <article className="mx-auto max-w-(--w-reading) [&_a]:underline [&_p]:leading-relaxed">
        <h1 className="text-3xl font-semibold text-ink">Impressum</h1>
        <p className="mt-2 text-ink-3">Information according to § 5 DDG and § 18 (2) MStV</p>
        <p className="mt-6">Veidi is a private, non-commercial project run by an individual.</p>
        <h2 className="mt-8 text-xl font-semibold text-ink">Operator</h2>
        <p className="mt-2">{name}</p>
        <p>{address}</p>
        <p>
          Email: <a href={`mailto:${email}`}>{email}</a>
        </p>
        <h2 className="mt-8 text-xl font-semibold text-ink">
          Responsible for content according to § 18 (2) MStV
        </h2>
        <p className="mt-2">{name}</p>
        <p>{address}</p>
        <p className="mt-8">
          See also the <Link href="/privacy">privacy policy</Link>.
        </p>
      </article>
    </main>
  );
}
