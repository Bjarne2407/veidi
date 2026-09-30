import { PrivacySection } from "./privacy-section";

export function RecipientsSection() {
  return (
    <>
      <PrivacySection id="recipients" title="Who else handles your data">
        <p>We use these processors, each under a data processing agreement.</p>
        <ul className="list-disc pl-6">
          <li>
            Cloudflare, Inc. (USA) hosts the app. Requests are handled in the Cloudflare data center
            nearest to you, which can be outside the EU.
          </li>
          <li>
            Neon (Databricks, Inc., USA) hosts the database, stored in Frankfurt (AWS eu-central-1).
          </li>
          <li>
            Brevo (Sendinblue SAS, Paris) sends our emails, such as sign-in codes, and keeps that
            data in the EU. Its emails contain a pixel that counts opens anonymously, without
            linking them to you.
          </li>
          <li>mailbox.org (Heinlein Hosting GmbH, Berlin) hosts our hello@veidi.app inbox.</li>
        </ul>
        <p>
          The Estonian audio is generated once when the app is built, using TartuNLP. No data about
          you goes to TartuNLP.
        </p>
      </PrivacySection>
      <PrivacySection id="us-transfer" title="Transfers to the US">
        <p>
          Cloudflare, Inc. and Databricks, Inc. (Neon) are US companies certified under the EU-US
          Data Privacy Framework (Art. 45 GDPR). The database itself is stored in Frankfurt.
        </p>
      </PrivacySection>
    </>
  );
}
