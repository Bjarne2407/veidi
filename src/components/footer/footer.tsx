import { FooterLinks, type FooterLinksProps } from "@/components/footer/footer-links";

export type FooterProps = FooterLinksProps;

export function Footer({ feedback }: FooterProps) {
  return (
    <footer className="flex flex-col items-center gap-2 pt-3 text-center">
      <FooterLinks feedback={feedback} />
      <p className="m-0 text-xs text-ink-3">
        Audio: Neurokõne (TartuNLP). Phrases are written with AI help and checked automatically, not
        by a native speaker. Please report mistakes.
      </p>
    </footer>
  );
}
