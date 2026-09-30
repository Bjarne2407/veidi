import { PrivacySection } from "./privacy-section";

export interface Operator {
  name: string;
  address: string;
  email: string;
}

export function ControllerSection({ operator }: { operator: Operator }) {
  return (
    <PrivacySection id="controller" title="Who is responsible">
      <p>
        Veidi is run by one person, {operator.name}, as a private individual under German law.{" "}
        {operator.name} is the controller under the GDPR.
      </p>
      <p>Address: {operator.address}</p>
      <p>
        Email: <a href={`mailto:${operator.email}`}>{operator.email}</a>
      </p>
    </PrivacySection>
  );
}
