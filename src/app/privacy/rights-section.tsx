import { PrivacySection } from "./privacy-section";

export function RightsSection({ email }: { email: string }) {
  return (
    <PrivacySection id="rights" title="Your rights">
      <p>You have the right to:</p>
      <ul className="list-disc pl-6">
        <li>get access to your data (Art. 15)</li>
        <li>have wrong data corrected (Art. 16)</li>
        <li>have your data erased (Art. 17)</li>
        <li>have processing restricted (Art. 18)</li>
        <li>receive your data in a portable format (Art. 20)</li>
      </ul>
      <div className="bg-paper-2 border-rule flex flex-col gap-2 rounded-md border p-4">
        <h3 id="objection" className="scroll-mt-6 font-semibold text-ink">
          Your right to object (Art. 21 GDPR)
        </h3>
        <p>
          Where we rely on our legitimate interest (abuse prevention, statistics, reports, the
          retention warning and bans), you can object at any time for reasons arising from your
          situation. Write to <a href={`mailto:${email}`}>{email}</a>.
        </p>
      </div>
      <p>
        In the app, &quot;Download my data&quot; gives you a file straight away with your account
        (including the invite link you used), your settings, your learning events, your reports and
        your sign-in sessions (created, last used, expiry). It leaves out the abuse counters, which
        are deleted within two days, the pending codes, which are deleted within about a day after
        they expire, and the provider logs (Cloudflare&apos;s request logs and Brevo&apos;s log of
        sent emails). The time of your last sign-in, the time a retention warning was sent and the
        ban flag with its reason are not in the file either. &quot;Delete my account&quot; deletes
        your account and its data. For anything else, write to the email address above.
      </p>
      <p>
        You can complain to a data protection authority, in particular where you live or work. The
        authority responsible for us is the Unabhängiges Landeszentrum für Datenschutz
        Schleswig-Holstein (ULD), Kiel,{" "}
        <a href="https://www.datenschutzzentrum.de">datenschutzzentrum.de</a>.
      </p>
    </PrivacySection>
  );
}
