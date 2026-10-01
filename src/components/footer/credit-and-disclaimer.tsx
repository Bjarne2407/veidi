import { CREDIT_TEXT, CREDIT_URL, DISCLAIMER } from "@/components/footer/credit";

/** The audio credit (linked) and the disclaimer, as inline content for a caller's paragraph. */
export function CreditAndDisclaimer() {
  return (
    <>
      <a
        href={CREDIT_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="text-ink-3 underline decoration-rule underline-offset-[3px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        {CREDIT_TEXT}
      </a>
      . {DISCLAIMER}
    </>
  );
}
