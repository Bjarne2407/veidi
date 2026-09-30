import { PrivacySection } from "./privacy-section";

export function RightsSection() {
  return (
    <PrivacySection id="rights" title="Your rights">
      <p>You have the right to:</p>
      <ul className="list-disc pl-6">
        <li>get access to your data (Art. 15)</li>
        <li>have wrong data corrected (Art. 16)</li>
        <li>have your data erased (Art. 17)</li>
        <li>have processing restricted (Art. 18)</li>
        <li>receive your data in a portable format (Art. 20)</li>
        <li>object to processing based on legitimate interest (Art. 21)</li>
      </ul>
      <p>
        In the app, &quot;Download my data&quot; and &quot;Delete my data&quot; do this straight
        away. For anything else, write to the email address above.
      </p>
      <p>
        You can also complain to a supervisory authority, for example the data protection authority
        of the German state (Land) where the operator lives.
      </p>
    </PrivacySection>
  );
}
