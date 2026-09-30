import { PrivacySection } from "./privacy-section";

export function PurposesSection() {
  return (
    <PrivacySection id="purposes" title="What we use your data for, and why">
      <p>We only process data for the purposes below. Each has a legal basis under the GDPR.</p>
      <h3 id="purpose-account" className="mt-2 font-semibold text-ink">
        Your account
      </h3>
      <p>
        We store your email address and the settings you choose so you can sign in and keep your
        progress. Legal basis: Art. 6(1)(b) GDPR, providing the service you asked for.
      </p>
      <h3 id="purpose-login-codes" className="mt-2 font-semibold text-ink">
        Login codes by email
      </h3>
      <p>
        We email you a one-time code to sign in. There are no passwords. Legal basis: Art. 6(1)(b)
        GDPR.
      </p>
      <h3 id="purpose-learning" className="mt-2 font-semibold text-ink">
        Learning events
      </h3>
      <p>
        Every answer you give is saved as an event, including what you typed, so the app can show
        you the right phrases at the right time and sync your progress between devices. Legal basis:
        Art. 6(1)(b) GDPR.
      </p>
      <h3 id="purpose-security" className="mt-2 font-semibold text-ink">
        Security logs and abuse prevention
      </h3>
      <p>
        We keep technical logs and limit how often login codes can be requested, to keep the service
        safe and stop abuse. Legal basis: Art. 6(1)(f) GDPR, our legitimate interest in a secure
        service.
      </p>
      <h3 id="purpose-admin" className="mt-2 font-semibold text-ink">
        Admin statistics and content reports
      </h3>
      <p>
        We look at usage statistics to see what works, and we read the reports you send about wrong
        or odd content. A report includes the phrase, what you typed and the page you were on. Legal
        basis: Art. 6(1)(f) GDPR, our legitimate interest in improving the content. You can object
        at any time (see your rights below).
      </p>
    </PrivacySection>
  );
}
