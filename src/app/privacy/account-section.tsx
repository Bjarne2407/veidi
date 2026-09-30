import { PrivacySection } from "./privacy-section";

export function AccountSection() {
  return (
    <>
      <PrivacySection id="email-required" title="Is an email address required?">
        <p>
          You can learn as a guest without one. Your progress then stays on your device and in a
          guest record. To save progress across devices you need an account, and an account needs an
          email address.
        </p>
      </PrivacySection>
      <PrivacySection id="automated-decisions" title="Automated decisions">
        <p>
          There is no automated decision-making or profiling within the meaning of Art. 22 GDPR. The
          review scheduler only picks which phrases to show you.
        </p>
      </PrivacySection>
    </>
  );
}
