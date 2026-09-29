# 12 reports

Wave 3 · depends on 03, 04 · lane `server + ui` · branch `pr/12-reports` · coder `sonnet`

## Goal

A report button on every phrase and a Feedback entry in the footer. Each
report is stored and emailed to Bjarne.

## Owns

`src/app/api/reports/route.ts`, `src/server/reports.ts`,
`src/components/report/**`, their tests.

## Read first

- `docs/architecture.md` (Reports).
- `docs/design/mockups/round-5.html` screen 12 (report sheet).
- `src/contracts/api.ts`, `src/server/mail.ts`.

## Steps

1. `POST /api/reports`: `requireSession`, Zod (category from the five in
   `docs/architecture.md`, note ≤ 1000 chars, context), insert, send email via
   `mail.ts` to the operator address from env; mail failure doesn't fail
   the request → verify: integration tests incl. mail throwing.
2. Rate limit: 20 reports per user per day → verify: test.
3. Context filled automatically: item id, exercise type, typed answer,
   path, app version (`NEXT_PUBLIC_COMMIT` set at build) → verify: test
   of the context builder.
4. Report sheet UI with category choice and note, success state →
   verify: component test, axe clean.
5. `ReportButton` for phrase rows and answer sheets; `FeedbackLink` for the
   footer → verify: component tests.

## Commits

`feat(server): store and email reports` · `feat(server): report rate
limit` · `feat(ui): report context` · `feat(ui): report sheet` ·
`feat(ui): report and feedback entry points`.
