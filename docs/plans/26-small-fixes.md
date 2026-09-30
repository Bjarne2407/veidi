# 26 small-fixes

Wave 6 · depends on nothing · lane `content` · branch `pr/26-small-fixes` · coder `sonnet`

## Goal

Three small decided fixes in one PR, one commit each.

## Owns

`content/unit-06.json`, `content/unit-09.json`, `src/generated/**` (by
`pnpm content:build` only), `content/pipeline/validation.md`,
`src/app/settings/app-version.ts` and its test.

## Read first

- blocked.md "fix-us leftovers", "C7 rerun unit 12 verbatim".
- `docs/content.md` (content rules), `src/app/settings/app-version.ts`.

## Steps

1. Sound notes u06-1, u09-1, u09-2 (including the *law* line) describe
   the mouth position with no English reference word → verify:
   `pnpm content:check && pnpm content:build`; `grep -n` shows the new
   notes; no English reference word left in those three notes.
2. validation.md: u12 c12-2-09 downgraded from blocking to minor (kept as
   a stock phrase), in the table and at its detail → verify: `grep -n
   c12-2-09 content/pipeline/validation.md`.
3. The settings version line reads from a constant instead of importing
   `package.json` → verify: the version test; `pnpm build` green.

## Commits

`fix(content): sound notes without English reference words` ·
`docs(content): c12-2-09 is minor` · `refactor(app): version line from a
constant`.
