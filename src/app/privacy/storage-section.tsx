import { PrivacySection } from "./privacy-section";

export function StorageSection() {
  return (
    <PrivacySection id="cookies-storage" title="Cookies and local storage">
      <p>
        Veidi sets one session cookie, which is strictly necessary to keep you signed in. It also
        uses local storage and IndexedDB in your browser for your progress and device settings.
      </p>
      <p>
        There is no tracking and no request to third parties, so there is no cookie banner (§25(2)
        Nr. 2 TDDDG).
      </p>
    </PrivacySection>
  );
}
