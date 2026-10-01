import { PrivacySection } from "./privacy-section";

export function StorageSection() {
  return (
    <PrivacySection id="cookies-storage" title="Cookies and local storage">
      <p>
        Veidi uses two cookies, both strictly necessary: a session cookie that keeps you signed in
        (up to 90 days) and, if you came through an invite link, an invite cookie (7 days). Your
        browser&apos;s local storage and IndexedDB hold your device settings and your progress,
        including answers not yet sent. Local storage also holds two small entries:
        veidi.installShown, which remembers that the install prompt was shown, and
        better-auth.message, which tells your other open tabs that you signed in or out. These are
        strictly necessary too. There is no tracking and nothing is loaded from other
        companies&apos; servers, so no consent banner is needed (§ 25 (2) no. 2 TDDDG).
      </p>
    </PrivacySection>
  );
}
