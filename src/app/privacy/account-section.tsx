import { PrivacySection } from "./privacy-section";

export function AccountSection() {
  return (
    <>
      <PrivacySection id="email-required" title="Is an email address required?">
        <p>
          You can try Veidi for a day without an email address. After that, an account with an email
          address is needed to keep learning. No law or contract requires it; it&apos;s how we keep
          your progress safe.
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
