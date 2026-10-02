import { PrivacySection } from "./privacy-section";

export function PurposesSection() {
  return (
    <PrivacySection id="purposes" title="What we use your data for, and why">
      <p>We only process data for the purposes below. Each has a legal basis under the GDPR.</p>
      <h3 id="purpose-account" className="mt-2 font-semibold text-ink">
        Your account
      </h3>
      <p>
        We store your email address, your settings, when you joined and which invite link you used,
        so you can sign in and keep your progress. With your account we also store the time of your
        last sign-in and, for each sign-in session, its times (created, last used, expiry). If they
        apply, the time a retention warning was sent and a ban flag with its reason are stored there
        too; they have their own entries below. Legal basis: Art. 6(1)(b) GDPR, providing the
        service you asked for.
      </p>
      <h3 id="purpose-login-codes" className="mt-2 font-semibold text-ink">
        Login codes by email
      </h3>
      <p>
        We email you a six-digit code to sign in, valid for 10 minutes. We only store it scrambled
        (hashed). There are no passwords. Legal basis: Art. 6(1)(b) GDPR.
      </p>
      <h3 id="purpose-learning" className="mt-2 font-semibold text-ink">
        Learning events
      </h3>
      <p>
        Every exercise you do is saved as an event: when it happened, your device&apos;s time zone
        offset (which is a rough hint of where you are), what you practiced, what you typed, whether
        it was right and how long you took. We use this to schedule your reviews, count your days
        and streak correctly, and sync your progress between devices. Legal basis: Art. 6(1)(b)
        GDPR.
      </p>
      <LegitimateInterestPurposes />
    </PrivacySection>
  );
}

// The entries that rest on Art. 6(1)(f).
function LegitimateInterestPurposes() {
  return (
    <>
      <h3 id="purpose-security" className="mt-2 font-semibold text-ink">
        Security logs and abuse prevention
      </h3>
      <p>
        To stop abuse, we count requests per IP address and per email address, for example how often
        login codes are asked for. Abuse counters hold a pseudonymized form of the email address and
        network, deleted within two days. Our host Cloudflare keeps technical request logs for 3
        days so we can find and fix errors. Legal basis: Art. 6(1)(f) GDPR, our legitimate interest
        in a secure, working service.
      </p>
      <h3 id="purpose-retention-warning" className="mt-2 font-semibold text-ink">
        Warning before an unused account is deleted
      </h3>
      <p>
        If you haven&apos;t used your account for almost 12 months, we email you a warning two weeks
        before we delete it, so you can keep it by signing in once. For this we use your email
        address and the time of your last activity, and we store when the warning was sent, until
        the account is deleted. Legal basis: Art. 6(1)(f) GDPR, our legitimate interest in not
        keeping unused accounts and in telling you before we delete one.
      </p>
      <h3 id="purpose-bans" className="mt-2 font-semibold text-ink">
        Bans
      </h3>
      <p>
        If an account is used to abuse Veidi, we can ban it by hand. We store a ban flag and, if we
        wrote one down, the reason with the account. A banned account can&apos;t sign in, and it is
        kept so the same email address can&apos;t sign up again. Legal basis: Art. 6(1)(f) GDPR, our
        legitimate interest in keeping abuse out of the service.
      </p>
      <h3 id="purpose-admin" className="mt-2 font-semibold text-ink">
        Admin statistics and content reports
      </h3>
      <p>
        When you report a phrase, we store your note, the phrase, the exercise, what you typed, the
        page and the app version, linked to your account. We get a short email that a new report
        arrived, without its content. We also look at statistics computed from the stored progress
        (for example how many people finish a lesson) and a list of learners with their activity.
        There is no extra tracking for this. Legal basis: Art. 6(1)(f) GDPR, our legitimate interest
        in improving the content. You can object at any time (see{" "}
        <a href="#objection">&quot;Your right to object&quot;</a>).
      </p>
    </>
  );
}
