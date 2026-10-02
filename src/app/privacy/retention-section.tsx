import { PrivacySection } from "./privacy-section";

export function RetentionSection() {
  return (
    <PrivacySection id="retention" title="How long we keep it">
      <ul className="list-disc pl-6">
        <li>Guest data: deleted after 30 days without activity.</li>
        <li>Accounts: deleted after 12 months without activity. We email you two weeks before.</li>
        <li>Banned accounts: kept, so the same email address can&apos;t sign up again.</li>
        <li>Reports: deleted together with your account.</li>
        <li>
          &quot;Delete my account&quot; deletes everything at once. The database&apos;s restore
          history keeps a copy for up to 6 hours; any manual backup is deleted within 30 days.
        </li>
        <li>Sign-in sessions: end 90 days after you last used Veidi.</li>
        <li>Sign-in codes: useless after 10 minutes.</li>
        <li>
          Abuse counters hold a pseudonymized form of the email address and network, deleted within
          two days.
        </li>
        <li>Cloudflare request logs: deleted after 3 days.</li>
        <li>The invite cookie: expires after 7 days.</li>
        <li>
          Emails you send to hello@veidi.app: deleted once handled, at the latest after 12 months.
        </li>
        <li>Emails Brevo sent: its log is deleted after 1 month.</li>
        <li>
          If you ask for a code and never sign up: the code is deleted within about a day after it
          expires, the abuse counter for your address within two days, and the email with the code
          stays in Brevo&apos;s log for 1 month.
        </li>
      </ul>
    </PrivacySection>
  );
}
