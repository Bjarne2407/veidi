# 15 legal-pwa

Wave 2 · depends on 04 · lane `ui` · branch `pr/15-legal-pwa` · coder `sonnet`

## Goal

Impressum, privacy policy and footer with disclaimer and credits; `noindex`
while invite-only; PWA manifest and icons.

## Owns

`src/app/impressum/**`, `src/app/privacy/**`, `src/components/footer/**`,
`src/app/manifest.ts`, `src/app/robots.ts`, `public/icons/**`,
`public/og.png`, root metadata in `src/app/layout.tsx`.

## Read first

- `docs/legal.md`, Decisions (Operator), Milestones (disclaimer,
  credit, noindex).
- `docs/design/spec.md` (app icon, manifest colours, Round 6 link preview).

## Steps

1. Privacy policy text covering every item in the Legal checklist's
   privacy bullet, in plain English → verify: a checklist in the PR body
   maps each required item to a paragraph.
2. Impressum with placeholders `{{OPERATOR_NAME}}`, `{{OPERATOR_ADDRESS}}`,
   `{{CONTACT_EMAIL}}` read from env at build → verify: build fails in
   production mode when they're missing.
3. Footer: disclaimer (AI-written, checked automatically, not by a native
   speaker, please report mistakes), "audio: Neurokõne (TartuNLP)",
   Impressum, Privacy, Feedback slot → verify: component test.
4. `noindex`: `robots.ts` disallows all and a `robots` meta on every page
   while `signup_mode` is `invite` → verify: test.
5. Manifest: name, short name, colours from tokens; icons 192, 512 and
   maskable 512 plus favicon and splash, exported from the round 5 design
   with a script (no runtime generation) → verify: Chrome Lighthouse
   installability passes in the preview.
6. Link preview: static `public/og.png` 1200 × 630 exported from
   `docs/design/mockups/round-6.html`, title "Veidi: a little Estonian, every day", the
   description from `docs/design/spec.md`, on every page → verify: the rendered
   `<head>` has the Open Graph and Twitter tags.

## Commits

`docs(legal): privacy policy` · `feat(ui): impressum` · `feat(ui): footer`
· `feat(app): noindex while invite-only` · `feat(app): pwa manifest and
icons` · `feat(app): link preview`.

## Escalate if

Exporting icons or the preview image from the design HTML fails. Ship
the manifest with the SVG penguin and log it in `docs/plans/blocked.md`. Legal text
is a draft either way; Bjarne reviews it in the morning (log that too).
