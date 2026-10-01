# 33 legal-wording

Wave 7 · depends on 28 (merges after 32, which sets the counter bound) · lane `legal` · branch `pr/33-legal-wording` · coder `sonnet`

This docs PR lands only this plan file and its README rows. The
implementation PR on `pr/33-legal-wording` adds the tests, the
`sectionIds` entries and the page edits.

## Goal

Make the privacy policy say what the code does, in the six places plan 28's
audit found (`docs/audits/2026-10-01-security.md`, R15, section 4.1 rows
3, 4, 12, 36, 43, 51, section 4.4 a). Decided by Bjarne on 2026-10-01
(blocked.md "28 security-audit privacy-wording"): all six before Friday,
in one legal PR. The lead drafts the sentences; Bjarne approves or rewords
them before merge. The branch follows E10 (`pr/NN-slug`); its slug starts
with `legal`, which is what the State line's `pr/legal-*` asks for.

The wording is a draft for Bjarne, not legal advice. The lead never writes
a claim the code doesn't back, and never changes a legal basis, the
controller, the authority, a processor or a retention period that a
decision row sets: those stay as they are, and a gap there is a question
in the PR body, not an edit.

## Owns

- `src/app/privacy/purposes-section.tsx`,
  `src/app/privacy/retention-section.tsx`,
  `src/app/privacy/rights-section.tsx`,
  `src/app/privacy/storage-section.tsx`
  (the six sentences and any new list item or paragraph they need, in
  the sections' existing markup), `src/app/privacy/page.tsx` (the
  "Last updated" line only) and `src/app/privacy/page.test.tsx`.
## Off limits

- Every other file. `docs/decisions.md` (plan 32 amends the
  L8 and L11 rows, blocked.md "32 mail-cap design · 2026-10-01 17:45"),
  the Impressum, the export
  (`src/app/api/export/**`; L11's content stays as decided), `src/server/**`,
  `src/client/**` and `src/contracts/**` are not edited; open plans 30,
  31, 32, 34 and C9 own their files. A sentence that would need a code
  change to become true is a question in the PR body, not an edit.

## Read first

- blocked.md "28 security-audit privacy-wording" (the spec) and "25
  retention · 2026-10-01 04:07" (why `last_seen_at` is not exported).
- `docs/audits/2026-10-01-security.md` sections 4.1, 4.4 and 4.5.
- `docs/decisions.md` rows L4, L6, L8, L10, L11 and P14 (American
  English); `docs/legal.md`.
- The code each sentence describes, as named per step below.

## Steps

Each step changes one statement, cites the backing code in a comment on
the PR (file and line), and adds its own `it(...)` in `page.test.tsx`,
named as behaviour (for example "says abuse counters are deleted within
two days"), that renders the page and finds the new text (and, where a
sentence is replaced, checks the old text is gone from the same
element's `textContent`; the greps below are secondary, since Prettier
can wrap a phrase across source lines). Every assertion is scoped to the
element the step names, never the whole page, so a sentence added
elsewhere can't satisfy it. The section ids sit on the `<h2>`, not on
the `<section>` (`src/app/privacy/privacy-section.tsx:14`), so "the
`#id` section" means the heading's parent,
`container.querySelector("#id")?.parentElement`, as `page.test.tsx:43`
and `:51` already do; "the paragraph after a heading" means the
heading's `nextElementSibling`. Each assertion is written and run before
its edit and shown failing in the PR body (one line per step), then
green after.

The abuse-counter bound is decided (blocked.md "32 mail-cap design ·
2026-10-01 17:45"): the sentence is "Abuse counters hold a pseudonymised
form of the email address and network, deleted within two days", the
same words plan 32 writes into L8 and L11. If Bjarne adds a clause to
that sentence (blocked.md "32 mail-cap new-address cap and L8 wording"),
plan 33 uses the sentence as it stands in L8 on main after 32 merges,
clause included. Decided there (Bjarne, 2026-10-01): plan 32 also stores
Better Auth's own limiter key pseudonymised (HMAC, through its custom
storage), so the sentence stays as decided; only if Better Auth doesn't
allow that does plan 32 add the clause "and the network address in plain
form for up to a day" to L8, and 33 copies whichever is on main. Plan 33 doesn't pick another
number and doesn't edit `docs/decisions.md`. If plan 32 is still open
when 33's PR is ready, 33 waits for it and rebases after it merges, so
the page never describes counters main doesn't have. Pending sign-in
codes keep the bound the code gives them: a code's expiry (10 min) plus
one interval of the daily job (`"crons": ["0 4 * * *"]` in
`wrangler.jsonc`, 24 h), because `pruneExpired` in
`src/server/retention.ts` only deletes expired rows; the draft says
"within about a day after the code expires", and the PR body shows that
arithmetic, including that one failed daily run (`runScheduledRetention`
logs it and waits for the next run) makes it about two days, so Bjarne
can judge "about".

1. Purposes (row 3): the retention warning mail and bans get a purpose
   entry each, in the style of the existing entries (what, why, which
   data, how long), with the legal basis the existing security and admin
   entries use, Art. 6(1)(f) as in `docs/legal.md`. Backing:
   `src/server/retention.ts` (the warning mail and its timestamp),
   `src/server/admin/users.ts` (ban flag and reason; `setUserBanned`
   always writes `ban_expires = null`, so the page names no ban expiry).
   The two new
   entries get headings with ids `purpose-retention-warning` and
   `purpose-bans`, and the test adds both ids to `sectionIds` → verify: `pnpm vitest run src/app/privacy` passes; the
   test finds each heading by id and, in the paragraph after it, these
   fixed phrases: after `#purpose-retention-warning` "warning" and "two
   weeks" (the page's retention line: two weeks before the 12-month deletion); after `#purpose-bans` "ban flag" and "reason"; after both
   "Art. 6(1)(f)"; red before the edit.
2. Account data (row 4): the paragraph right after the
   `#purpose-account` heading in `purposes-section.tsx` also names the last
   sign-in time, the time the retention warning was sent, the ban flag
   with reason, and the session times (created, last used, expiry). It
   names no IP address or user agent: the `session` table has both
   columns (`schema.ts:61-62`), but the hook at
   `src/server/auth/index.ts:101` nulls them, checked by
   `src/server/auth/session-privacy.int.test.ts:34-35`; the PR body cites
   the hook and that test for this sentence, not the schema (L8). Backing:
   `src/server/db/schema.ts` (`user` and `session` columns),
   `src/server/auth/index.ts` (the `last_seen_at` hook and the IP and
   user-agent hook) → verify: the
   test finds "last sign-in", "retention warning", "ban flag", "session"
   and the phrase "created, last used, expiry" (L11's wording) inside the paragraph after `#purpose-account`
   (its `nextElementSibling`) and neither "IP address" nor "user agent"
   there, red before the edit; step 1's new entries don't make it pass.
3. Abuse counters (rows 12, 36): "deleted after about an hour" becomes
   the decided sentence "Abuse counters hold a pseudonymised form of the
   email address and network, deleted within two days", in both places
   (the security purpose may keep its surrounding sentences). Backing:
   plan 32's counters and prune (HMAC keys in `rate_limit`, daily rows up
   to about 48 h) as merged on main. The sentence is copied from L8 on
   main after 32 merges, spelling and any added clause included; if those rows say "pseudonymised"
   (British) while P14 asks for American English, the lead keeps the
   rows' spelling and lists the spelling as a PR-body question. The lead
   also lists every writer of `rate_limit` keys on main after 32 (`grep -rn
   "rate_limit\|rateLimit" src/server`), naming both writers and their
   files: the per-email send counter in `src/server/auth/rate-limit.ts`
   (today `email-otp:<plain address>`, `:24`) and Better Auth's own IP and
   path limiter configured in `src/server/auth/index.ts:49-57`
   (`storage: "database"`), each with what its key holds after 32. If any
   key holds something the L8 sentence on main doesn't name (a raw IP or
   address the sentence leaves out), the page would claim more than the
   code does, so that is a PR-body question, not an edit (the rule under
   Goal). The PR body shows the counter
   arithmetic as it does for sign-in codes: a daily row's window, plus the
   prune at 04:00 UTC, plus one failed daily run (`runScheduledRetention`
   logs it and the next run is a day later, so about 72 h), so Bjarne can
   judge "within two days" as he judges "about a day" → verify: `grep -nF
   "deleted after about an hour" src/app/privacy/*-section.tsx` prints
   nothing (the old sentence, not the bare phrase, since L8 may keep
   "about an hour" for Better Auth's counters) (the test file is left
   out on purpose); `grep -nF "<the full decided sentence>"
   docs/decisions.md` shows the L8 and L11 rows on main (plan 32's edit;
   if it doesn't, 33 is not rebased onto 32 yet and doesn't merge); the
   test asserts the full sentence as it stands in L8 on main in the paragraph after
   `#purpose-security` (`purposes-section.tsx`) and in the `li` of the
   `#retention` section whose text starts with "Abuse counters"
   (`retention-section.tsx`), and that the old sentence "deleted after
   about an hour" (the string the grep uses, not the bare phrase) is gone
   from both, red before the edit; the writer list is pasted in the PR
   body and shows that no `rate_limit` key holds anything the L8 sentence
   on main doesn't name (with 32's hashed keys: no raw IP or address; with
   the fallback clause: a raw IP only from Better Auth's limiter, which
   the clause names); a raw key the sentence leaves out is the PR-body
   question and that sentence doesn't merge as written.
4. Never signed up (row 4.5 #3): one new `li` in the `#retention`
   section, starting with the fixed lead-in "If you ask for a code and
   never sign up", for an address that asks for a code and never signs
   up: the code row and the send counter are
   deleted: the code within about a day after it expires, the send
   counter within two days (the bounds from above), and the code mail stays in
   Brevo's log for the month the retention section already names
   ("Emails Brevo sent: its log is deleted after 1 month"). Backing:
   `src/server/retention.ts` (prune of expired `verification` rows),
   `retention-section.tsx` (the Brevo line) → verify: the test finds the
   `li` in the `#retention` section whose text starts with that lead-in
   and asserts "about a day", "two days" and "1 month" in that `li`'s
   `textContent` (text elsewhere in the section can't satisfy it), red
   before the edit.
5. Download my data (row 43): "all your data" becomes what the export
   holds, as L11 defines it (account incl. invite link, settings, events,
   reports, sessions), and says plainly what it leaves out (the abuse
   counters, deleted within two days, the pending codes, deleted within
   about a day after they expire, and the provider logs). It also names
   the last sign-in time, the time the retention warning was sent and
   the ban fields as not in the file, since step 2 lists them as account
   data and the export doesn't return them (L11, blocked.md "25
   retention · 2026-10-01 04:07"); this is mismatch (1) and is in the
   draft by default. The PR body asks Bjarne "keep or drop" for that
   clause. Backing: `src/app/api/export/route.ts`, `src/contracts/api.ts`
   (`exportResponseSchema`) → verify: `grep -n "all your data"
   src/app/privacy/rights-section.tsx` prints nothing; the test asserts,
   the five export parts (account,
   settings, events, reports, sessions), the three left-out groups
   (abuse counters, pending codes, provider logs), the three fields not
   in the file (last sign-in, retention warning, ban), and that "all
   your data" is gone, red before the edit. All of it is asserted inside
   the `<p>` in the `#rights` section whose text contains "Download my
   data", not the whole section ("reports", "account" and "abuse" already
   appear elsewhere in it): the account part as "invite link" (L11), the
   five parts as one regex over the draft's list, and the fields not in
   the file by their full phrases ("last sign-in", "retention warning",
   "ban flag"). The `<p>`'s `textContent` is split at the draft's fixed
   leave-out wording ("It leaves out"): the first half contains the five
   export parts and none of the six left-out phrases (abuse counters,
   pending codes, provider logs, last sign-in, retention warning, ban
   flag), and the second half contains all six, each a separate
   `toContain`, so a draft listing a left-out item as exported fails. The
   same `<p>` asserts the bounds "two days" and "about a day" and that
   "about an hour" is absent there. If Bjarne says "drop" for the
   not-in-the-file clause, the fix round removes the three field
   assertions from the second half and adds them as `not.toContain` on
   the whole `<p>`.
6. Storage (row 51): the storage section names the two localStorage keys
   it misses, `veidi.installShown` (the install prompt was shown) and
   `better-auth.message` (a sign-in or sign-out signal between tabs), as
   strictly necessary like the others (§ 25(2) no. 2 TDDDG, L6). It does
   not promise that log out or delete clears the device: that is plan
   34's code, and the sentence follows the code on main at the time the
   PR is opened. Backing: `src/app/session/install-prompt.ts`,
   `node_modules/better-auth` (the broadcast channel key),
   `src/client/device-settings.ts`, `src/client/queue.ts` → verify: the
   test finds both key names inside the `#cookies-storage` section, red
   before the edit, and `not.toMatch(/log(ging)? out|delet/i)` on that
   section's `textContent`, so no clearing promise slips in (if plan 34
   has merged and Bjarne wants the page to say log out clears the device,
   that sentence and this assertion change together, as a PR-body
   question).
7. "Last updated" in `page.tsx` becomes the date of the last wording
   change in the existing format ("October 2, 2026" style); the final
   fix round (after Bjarne's rewording, if any) updates it again →
   verify: the test finds the `<p>` whose text starts with "Last
   updated" and asserts its text equals "Last updated <new date>"
   exactly (format as on main). The expected date is the day of the last
   wording change, October 2, 2026 or later; if it is October 1, 2026
   (the date on main), step 7 has no red run and the PR body says so
   instead of claiming one.

Then the whole PR → verify: `bash scripts/ci-local.sh` green;
`pnpm exec playwright test e2e/day-one-gate.test.ts` green on both
projects (it opens `/privacy` and runs the axe check there); 375 px
screenshots of `/privacy`, light and dark, in
`.claude/review-assets/33-legal-wording/` for the design lens. The lead
pastes each command's output (and the step greps) in the PR body.

## PR body

A table with one row per changed sentence: section, old sentence, new
sentence, the code that backs it (file and line). Below it, the open
questions for Bjarne: at least "keep or drop" for step 5's not-in-the-file
clause, the spelling and any raw-IP `rate_limit` key from step 3, and
"within two days" against the counter arithmetic (about 72 h after one
failed daily run) next to "about a day" against the code arithmetic. The PR stays open
until the orchestrator has Bjarne's OK on the wording; his rewording is
a fix round like any other.

## Done when

- All six mismatches are closed in the page text, each sentence backed by
  the code named in the PR body, and the counter sentence matches plan
  32's L8 and L11 rows on main word for word.
- CI green, the e2e privacy axe check green, the four-lens review has no
  blocking findings, and Bjarne has approved the wording.

## Commits

`fix(legal): privacy purposes name the warning mail and bans` ·
`fix(legal): account data lists sign-in, warning, ban and session times` ·
`fix(legal): abuse counters and unsigned-up addresses state the decided bounds` ·
`fix(legal): download my data says what the export holds` ·
`fix(legal): storage names the install and sign-in keys` (this last
commit also carries step 7's "Last updated" date and its exact-date test,
re-touched in the final fix round)
