import type { Metadata } from "next";

import { env } from "@/server/env";

import { AccountSection } from "./account-section";
import { ControllerSection } from "./controller-section";
import { PurposesSection } from "./purposes-section";
import { RecipientsSection } from "./recipients-section";
import { RetentionSection } from "./retention-section";
import { RightsSection } from "./rights-section";
import { StorageSection } from "./storage-section";

export const metadata: Metadata = {
  title: "Privacy",
};

export default function PrivacyPage() {
  const operator = {
    name: env.OPERATOR_NAME ?? "{{OPERATOR_NAME}}",
    address: env.OPERATOR_ADDRESS ?? "{{OPERATOR_ADDRESS}}",
    email: env.CONTACT_EMAIL ?? "{{CONTACT_EMAIL}}",
  };
  return (
    <main className="min-h-screen bg-paper px-5 py-8 text-ink-2">
      <article className="mx-auto max-w-(--w-reading) [&_a]:underline [&_p]:leading-relaxed">
        <h1 className="text-3xl font-semibold text-ink">Privacy</h1>
        <p className="mt-2 text-ink-3">Last updated September 30, 2026</p>
        <ControllerSection operator={operator} />
        <PurposesSection />
        <RecipientsSection />
        <RetentionSection />
        <RightsSection email={operator.email} />
        <AccountSection />
        <StorageSection />
      </article>
    </main>
  );
}
