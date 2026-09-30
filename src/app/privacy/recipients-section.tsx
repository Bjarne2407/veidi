import { PrivacySection } from "./privacy-section";

export function RecipientsSection() {
  return (
    <>
      <PrivacySection id="recipients" title="Who else handles your data">
        <p>We use three processors, each under a data processing agreement.</p>
        <ul className="list-disc pl-6">
          <li>Cloudflare hosts the app (Cloudflare Workers).</li>
          <li>Neon hosts the Postgres database, in Frankfurt (eu-central-1).</li>
          <li>Brevo, a French company, sends our emails and keeps that data in the EU.</li>
        </ul>
        <p>
          The Estonian audio is generated once when the app is built, using TartuNLP. No data about
          you goes to TartuNLP.
        </p>
      </PrivacySection>
      <PrivacySection id="us-transfer" title="Transfers to the US">
        <p>
          Cloudflare is a US company. For the app host, data may be transferred to the US under the
          EU-US Data Privacy Framework. Our database is in Frankfurt. Emails go through Brevo, which
          keeps data in the EU.
        </p>
      </PrivacySection>
    </>
  );
}
