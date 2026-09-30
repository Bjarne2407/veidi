import { PrivacySection } from "./privacy-section";

export function RetentionSection() {
  return (
    <PrivacySection id="retention" title="How long we keep it">
      <ul className="list-disc pl-6">
        <li>Guest data is deleted after 60 days without activity.</li>
        <li>
          A saved account is deleted after 12 months without activity. We email you two weeks
          before.
        </li>
        <li>Reports you sent are deleted together with your account.</li>
        <li>&quot;Delete my account&quot; in the app deletes everything immediately.</li>
      </ul>
    </PrivacySection>
  );
}
