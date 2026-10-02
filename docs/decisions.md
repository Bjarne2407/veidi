# Decisions

Every decision about Veidi, in one place. Each row says what was decided
and why, and links to where the detail lives. Decided by Bjarne on
2026-09-29 unless the row gives a later date.

To change a decision: change the row here and the detail file it links to
in the same commit, and add the date. Never silently contradict a row in
code; a plan that needs a different decision stops and writes to
`docs/plans/blocked.md`.

IDs: **P** product, **A** architecture, **L** legal and operations,
**UX** design, **E** engineering standards, **B** build process.

## Product

| ID | Decision | Why | Detail |
|---|---|---|---|
| P1 | Veidi teaches Estonian A1 and A2 to English speakers, about 25 units. A1 (units 1–12) in the beta, A2 weekly after | A1 + A2 is what makes the app useful beyond the first weeks | [product](product.md) |
| P2 | Name Veidi ("a bit, a little"), veidi.app, to be registered at Cloudflare Registrar (still free when checked 2026-09-30; register in the plan 19 setup session) | Soft, short, Estonian. No conflicting company or EU trademark found | [design spec](design/spec.md#name) |
| P3 | Milestones: beta for Bjarne + 10–20 friends on Fri 2 Oct 2026, public launch 1–2 weeks later | Find bugs and bad content with people who will say so | [product](product.md#milestones) |
| P4 | Keep the old planner's adaptation unchanged; add word tiles before typing and õ ä ö ü buttons. No placement test yet. One exception: a timed session introduces at most one new lesson unless nothing else is left; "keep going" may start the next. **2026-10-01** (one lesson) A second one: the unit gate and the load check hold a lesson back unless the backlog would starve new lessons: after 5 practised days without a new lesson, the next session starts with one (plan 29, Bjarne authorized the fix). **2026-10-01** (lesson floor) | The old app already adapts per card, pace and weak spot. What's missing is a gentler start for beginners on a phone. Veidi's lesson intro is one screen, so the ported time estimate let a fast learner take three lessons before the first practice. The simulation in [the learning design audit](audits/2026-10-01-learning-design.md) showed learners at 70% accuracy stuck on the unit gate for weeks and slow learners more than 7 days without a lesson | [product](product.md#milestones) |
| P5 | Sessions of 5, 10 or 15 minutes or open, default 10, remembered. First session skips the picker. Daily capacity floor 5 min. A guest who ends the first session early sees the same skippable "save your progress" prompt as after the summary. **2026-10-01** (early end) | Short daily sessions are the goal. 5 minutes keeps a streak alive on a bad day | [product](product.md#milestones) |
| P6 | Tiles ↔ typing per card: 2 correct tile answers → typing; 2 wrong typed in a row → back to tiles (typos don't count); 1 correct tile after a fallback → typing. Tile ratings: Good while new, Hard after a fallback, Again when wrong. **2026-09-30** | Beginners build before they type; struggling cards get support back without being stuck there. Recognition is weaker evidence than recall | [standards](standards.md#product-rules-decided-with-the-standards) |
| P7 | No native-speaker review, also not before the public launch. Validation stage, user reports and a disclaimer instead | Bjarne's call. Reports and the admin error-rate list show where content is off | [content](content.md) |
| P8 | Money: none. Free, no donations, no ads | As little admin overhead as possible. Monetising (e.g. an AI speaking assistant with the university's language department) is a later decision | [product](product.md) |
| P9 | Report button on every phrase plus a Feedback entry; each report stored, and Bjarne gets a short notification email ("New report, see /admin") without the report's content. **2026-09-30** (notification only) | Content errors are the main risk; reports feed the validation stage. Keeping report content out of the inbox means less personal data to handle there | [architecture](architecture.md) |
| P10 | Admin page `/admin`: access and invites, reports inbox, users, analytics, content quality, in that priority. All five ship in the beta; nothing is cut (plans 16 and 17). **2026-10-01** | Closed beta by invite link, and a way to see where content is off | [product](product.md#milestones) |
| P11 | Round 5 Beta screens and all of round 6 (living penguin, flower meter, kannel sounds, link preview) ship in the beta. **2026-09-30** | First impression; the story for people is in [story](story.md) | [design spec](design/spec.md) |
| P12 | "Download my data" ships in the beta, not only before the public launch. **2026-09-30** | It's small, the design has it, and access requests are self-service from day one | [plan 08](plans/08-account-link-delete.md) |
| P13 | Out for now: placement test, leaderboards, XP, friends, reminders/push, native apps, user-editable content, analytics beyond the admin page | Only if people ask for them after the beta | [product](product.md#milestones) |
| P14 | The English side of the course and the app is American English (spelling and word choice), for all current and future content. **2026-09-30** | What Duolingo teaches and what most learners read online; Bjarne's preference | [blocked.md C7 english-variety](plans/blocked.md) |
| P15 | Practice variety: every word-tile build mixes in 2–3 wrong tiles taken from other phrases of the same lesson (never a word that also fits the answer); P6's tile ↔ typing rules stay. Once a card is in review, its typed mode rotates: gap fill about 40%, the whole phrase about 35%, audio-only dictation about 25%, chosen deterministically per card and review. Learning cards keep the gap fill. **2026-10-01** | A one-tile build isn't a retrieval; after tiles almost every card was a one-word gap fill (432 of 473 items have one), so learners rarely produced a whole phrase or answered from sound alone | [standards](standards.md#product-rules-decided-with-the-standards) |
| P16 | One credit and disclaimer wording everywhere. Disclaimer: "Phrases are written with AI help and checked automatically, not by a native speaker. Please report mistakes." Credit: "Audio: Neurokõne by TartuNLP, University of Tartu", linked to neurokone.ee. First visit shows the disclaimer; the home and progress footers show both; Settings > About shows both with the version. **2026-10-01** | The app had three wordings and none on home. Attribution isn't legally required (we ship generated audio, not their software), but we credit them anyway | [product](product.md#milestones) |

## Architecture

| ID | Decision | Why | Detail |
|---|---|---|---|
| A1 | Next.js 16 (App Router, TypeScript, ≥16.3.7), Postgres, Drizzle, Better Auth, Zod, ts-fsrs | Bjarne's choice. Better Auth has a Drizzle adapter; Drizzle is light on Workers and works with Neon's serverless driver | [architecture](architecture.md) |
| A2 | Cloudflare Workers Free via OpenNext + Neon Postgres Free (Frankfurt); email per A6. Fallback Workers Paid, plan B Railway. Backups: Neon's own restore history (6 hours on Free) plus a manual Neon snapshot before risky changes; no GitHub backup job. Look at Neon Launch with daily snapshots (about $2–6/month) again before the public launch. **2026-09-30** (backups) | Free, DPAs on the free plans, domain registered at Cloudflare (P2). Neon keeps data several times within Frankfurt; the remaining risk is our own mistakes. GitHub's DPA doesn't cover free accounts, so no backups there | [architecture](architecture.md), [plan 19](plans/19-hosting.md) |
| A3 | Build and test locally first; accounts and the hosting gate on Wed or Thu. **2026-09-30** | No accounts yet; nothing in the build needs them | [plan 19](plans/19-hosting.md) |
| A4 | Login: guest for the first day, then email + 6-digit one-time code. After the first session a skippable "save your progress" prompt; from the next day (4 am rollover) the same screen is a gate: sign up to keep learning, plus a quiet "I already have an account". The gate covers home, session and progress; settings (with export and delete) and the legal pages stay open. "Log in" links open a real log-in screen (title "Log in", no "Not now"); an unknown email while invite-only says so plainly. No Google. **2026-09-30** (day-one gate), **2026-10-01** (settings open, log-in screen) | Trying needs no signup; after that, progress is only safe with an account. A code works inside an installed PWA, a magic link opens Safari. Less data, one processor fewer | [architecture](architecture.md) |
| A5 | Sessions 90 days, rolling, in the database and the browser cookie. Only `sign-in` email codes are accepted; the code proves the address, no separate verification. Admin sessions get a shorter limit (or a fresh code before admin actions) in plan 16. **2026-09-30** | People who come back weekly never see the code screen again. Matches Notion; a fixed expiry interrupts daily learners for little gain. A second code type only added an account-existence timing leak | [architecture](architecture.md), [blocked.md 03](plans/blocked.md) |
| A6 | Email: Brevo (Sendinblue SAS, Paris, EU data) sends the app's mail as hello@veidi.app, behind one `src/server/mail.ts`; the hello@veidi.app inbox is mailbox.org (Heinlein Hosting GmbH, Berlin), domain and DNS stay at Cloudflare. The code email is designed HTML with the penguin. Brevo's open pixel can't be removed from HTML mail: anonymous tracking on, disclosed in the privacy policy, and Bjarne asks Brevo support to switch transactional tracking off (then the sentence goes). Brevo log retention set to 1 month. **2026-09-30** | No US transfer for users' email addresses. Free 300/day. Bjarne wants a designed email; a real mailbox lets him reply as hello@. Swapping provider is a one-file change. Scaleway TEM (no tracking) was the alternative | [architecture](architecture.md), [blocked.md 15 legal-review email-provider](plans/blocked.md) |
| A7 | Server code: Route Handlers under `app/api/*` with Zod for every mutation. No Server Actions, enforced by lint | Every Server Action is a public POST endpoint easy to forget to protect; CVE-2025-55182; the sync needs plain HTTP anyway; stays usable for a native app | [architecture](architecture.md) |
| A8 | Progress is an append-only event log, replayed on the client by a reducer | No sync conflicts, guest merge is a union, retries are safe, per-user FSRS optimisation later needs the full history | [architecture](architecture.md) |
| A9 | Content lives in the repo as JSON, never in the DB. Item IDs are stable | Every change is a reviewable diff, deploys with the app, no admin panel | [architecture](architecture.md), [content](content.md) |
| A10 | FSRS-6 via ts-fsrs behind `src/domain/srs.ts`, verified against the old `fsrs.mjs` | Official implementation; parity test proves nothing changed for learners | [plan 01](plans/01-srs.md) |
| A11 | Offline: IndexedDB event queue for the beta; full offline (service worker) only if people ask | A dropped connection never loses an answer; full offline is more work than the beta needs | [architecture](architecture.md) |
| A12 | Audio from TartuNLP Neurokõne, generated once at build time, credited (P16) | Service code is MIT; the model weights are published in the same MIT repo without a separate licence, the vocoder is Apache-2.0; no terms restrict this use and attribution is customary, not required (checked **2026-10-01**). Fallback: run the open model ourselves | [content](content.md) |
| A13 | Kannel sounds made in the browser (Web Audio, Karplus-Strong), no audio files. **2026-09-30** | Feels handmade, costs nothing to ship | [design spec](design/spec.md#round-6-feel-agreed-2026-09-30-ships-in-the-beta) |
| A14 | UI kit: Tailwind + shadcn/ui. Install as a PWA | Accessible basics without building them; feels like an app, no app store | [architecture](architecture.md) |
| A15 | Every progress event stores the UTC offset (minutes) of the moment it happened; day counting (4 am rollover) uses it, not the device's zone. Contract change after 00, landed as its own PR (#36) before 05. The card does not store the last review's offset; the rare one-day difference after a 4–5 am review plus a clock change or trip is accepted. **2026-09-30** | Replaying one log on any device gives the same days, due dates and streak, also when travelling | [blocked.md 01 srs · 04:40](plans/blocked.md) |
| A16 | Production is Postgres 18 at Neon behind Cloudflare Hyperdrive, with `pg` as the only driver and Hyperdrive's query caching off. Cloudflare deploys the `production` branch, not `main`: work merges into `main` as before, and a release is `scripts/release.sh`, which moves `production` forward to a `main` commit whose `ci` and `e2e` checks passed on GitHub's runner (fast-forward only, never a squash, so the two never diverge). The hosted workflow runs only on demand: `release.sh` starts it for the commit to release and waits for it (B10). The build migrates Neon, then builds and deploys the Worker. Undo a bad release by rolling the Worker back in the dashboard; migrations do not roll back, so take a Neon snapshot first when one is risky (A2). **2026-10-01**, **2026-10-02** (hosted run on demand) | Friends use veidi.app while agents merge many PRs a night; a release should be a choice. One driver means production runs what the tests cover. A cached read could outlive a logout. No harness change: `main` stays where work lands | [plan 19](plans/19-hosting.md) |

## Legal and operations

| ID | Decision | Why | Detail |
|---|---|---|---|
| L1 | Operator: Bjarne as a private individual, under German law | Simplest and cheapest. A company or non-profit is a question for when it outgrows this | [legal](legal.md) |
| L2 | Impressum address: Bjarne's own flat in Germany | Safer than his parents' place if he moves; update the page when he does | [legal](legal.md) |
| L3 | Impressum and full privacy policy from day one, also for friends. Terms before going public | Bjarne's call: as official as possible | [legal](legal.md) |
| L4 | Retention: guests deleted after 30 days inactive (60 until 2026-09-30, shortened with the A4 gate), accounts after 12 months with a warning 2 weeks before; "delete my account" is immediate. The daily job lands before the beta. **2026-09-30** (job before the beta) | Keep only what's used; what the privacy policy promises should run from day one | [architecture](architecture.md) |
| L5 | No outside emails needed while the project is free; TTS licence checked | Nothing to ask anyone for | [content](content.md) |
| L6 | No third-party requests from the page, no cookie banner | Fonts self-hosted, no CDNs or embeds, only strictly necessary storage (§25(2) Nr. 2 TDDDG) | [legal](legal.md) |
| L7 | EKI word lists only for internal coverage checks, never in git or the app | EU database right on the lists | [content](content.md#copyright) |
| L8 | Sessions don't store IP address or user agent (blanked when a session is created). Abuse counters hold a pseudonymized form of the email address and network, deleted within two days. **2026-09-30**, **2026-10-02** (counters) | Nothing reads them; 90 days of full IPs isn't defensible for security. Undo is one hook, the columns stay | [architecture](architecture.md) |
| L9 | Cloudflare Workers Logs on for the beta (3 days on Free), set explicitly in `wrangler.jsonc`. Bot Fight Mode stays off (it sets a cookie). Proper error monitoring (a free hosted tool) is a follow-up during or after the beta. **2026-09-30** | Debugging friends' problems in the first weeks; 3 days is short | [plan 19](plans/19-hosting.md) |
| L10 | Impressum cites § 5 DDG and § 18 (1) MStV, no § 18 (2) block. One contact address, hello@veidi.app, for Impressum, privacy policy and as mail sender. Name and address only in hosting env, never in git. The privacy policy says "we" and states that one person runs Veidi; competent authority ULD Schleswig-Holstein. **2026-09-30** | A language course isn't journalistic-editorial. hello@ reads naturally in American English (P14). A semester in Tartu isn't an establishment | [legal](legal.md) |
| L11 | "Download my data" exports everything held about the person: account (incl. invite link), settings, events, reports, sessions (created, last used, expiry). Not the abuse counters (pseudonymized, deleted within two days) or Cloudflare's logs (3 days). Contract change to `exportResponseSchema`, its own PR. **2026-09-30**, **2026-10-02** (counters) | Access requests stay fully self-service; Bjarne never exports by hand | [blocked.md 15 legal-pwa](plans/blocked.md) |

## Design

| ID | Decision | Why | Detail |
|---|---|---|---|
| UX1 | Direction B "Jää": calm, Nordic, friendly; centred layouts, soft panels, filled buttons, feedback in a bottom sheet | Chosen over A (serif, hairlines) and C (italic serif, tints) | [design spec](design/spec.md#direction) |
| UX2 | One accent colour, cornflower (rukkilill). Correct is cornflower, never green. No flag colours, no owl | One calm accent that doubles as the gamification | [design spec](design/spec.md#colour) |
| UX3 | Penguin mascot, unnamed for now (beta group votes) | Original, works small; the story is in [story](story.md) | [design spec](design/spec.md#penguin) |
| UX4 | Schibsted Grotesk, one family, self-hosted via `next/font` | Covers õ ä ö ü š ž; no third-party requests | [design spec](design/spec.md#type) |
| UX5 | `docs/design/mockups/round-5.html` is the reference for every screen, `round-6.html` for feel. When the spec and the HTML disagree, the HTML wins. **2026-09-30** | Final rounds agreed with Bjarne | [design spec](design/spec.md) |
| UX6 | Brand colour tokens are `--brand`, `--brand-ink`, `--brand-soft`; shadcn keeps `--accent` as its hover tint. **2026-09-30** | Avoids the clash with shadcn's own `--accent` | [design spec](design/spec.md#tailwind-and-shadcnui) |
| UX7 | Gamification grows over time (meadow, ice floes, stamp book) after the beta, in the order beta feedback suggests | Fits the calm look; not needed for Friday | [design spec](design/spec.md#round-5-agreed-2026-09-30) |
| UX8 | The new lesson is a run of cards, one idea per screen: each paragraph of the grammar note is a card (a table stays with the paragraph before it), then the sound note the same way with the word pairs on its last card, then the phrases. One column at every size, footer pinned (Back, Continue, Practice these). Phrase rows and pair tiles play on a tap; the tapped phrase row opens for Slow and Report a mistake. For this screen the reference is `docs/plans/44-lesson-intro-mockup.html`, which replaces round 5's screen 3 and the spec's "New lesson" rows (an exception to UX5). **2026-10-02** | Round 5 drew a three-line note and four phrases; the real lessons have up to 2,450 characters of grammar, tables, word pairs and up to 16 phrases, and one scroll of all of it was too full. Bjarne chose cards over three scrolling steps for the room on each screen | [plan 44](plans/44-lesson-intro.md) |

## Engineering standards

All **2026-09-30**. The rules themselves are in [standards](standards.md).

| ID | Decision |
|---|---|
| E1 | GitHub repo private for good: `Bjarne2407/veidi`, over SSH via the `github.com-privat` alias |
| E2 | Layered `src/`: app, contracts, domain, server, client, components |
| E3 | ESLint (flat) + Prettier |
| E4 | TypeScript at maximum strictness |
| E5 | Import boundaries enforced by lint |
| E6 | Vitest + Docker Postgres + Playwright/axe; 90% coverage on domain code only |
| E7 | Zod at every boundary, throw only on broken invariants |
| E8 | Style guide as in [standards](standards.md#style-guide) |
| E9 | Review: four lenses in fresh sessions, blocking or note, at most 2 fix rounds. A third round needs no one's OK when round 2 leaves at most 2 blocking findings that were raised before and aren't product, copy or legal questions. Findings about items already escalated in blocked.md are notes, not blocking. **2026-10-01** (third round) |
| E10 | Branch `pr/NN-slug`, worktree `.claude/worktrees/NN-slug` (inside the repo, ignored by every tool; `../veidi-wt/` until 2026-10-01), squash merge, conventional commits |
| E11 | Node 24 LTS, pnpm pinned |

## Build process

All **2026-09-30**. Detail in [plans](plans/README.md).

| ID | Decision | Why |
|---|---|---|
| B1 | One plan per PR in `docs/plans/`, built by an orchestrator in herdr with one worktree per plan | Small reviewable PRs, parallel work without collisions |
| B2 | Contracts (`src/contracts`) and all dependencies land in the foundation (00) and are frozen after | Parallel plans never fight over shared files |
| B3 | Models: Opus for the main orchestrator, Opus plan lead per worktree, Sonnet coder subagents per step (Opus coder for 01, 05, 08, 09 and C4–C7), Opus reviewers in fresh `claude -p` sessions | Judgment where it matters, cheap tokens for well-specified code; the domain, data-loss and Estonian-language plans get the stronger coder |
| B4 | 4 plans in parallel, critical path first | Widest wave; keeps rate limits and the laptop comfortable |
| B5 | Auto-merge on green: the orchestrator merges a PR with `scripts/merge-when-green.sh` when its head commit carries the `local-gate` status (B10), its title passes commitlint and no review lens marked it blocking. No hosted run starts on a pull request or on a push to `main`. The harness deny list and the bash guard are the only guard on `main`. **2026-09-30**, **2026-10-02** (local gate) | Later waves need earlier ones merged. The hosted run was almost always a second copy of a run that had passed on the Mac, and it used up October's Actions minutes in two days ([proposal](plans/runs/2026-10-02-ci-proposal.md)). |
| B6 | Workers run in auto mode with a deny list and hooks; blocked questions go to `docs/plans/blocked.md` | Nothing stalls on a prompt at night; product questions are never guessed |
| B7 | Tests use Docker Postgres, one database per worktree | Close to production, isolated per worktree |
| B8 | The content lane runs beside the app lane, one fresh session per stage | Validation never grades its own work |
| B9 | Documentation lives in one `docs/` directory, split by topic, with this register | Workers read only what their plan needs |
| B10 | The local run is the merge gate, with proof. `scripts/local-gate.sh` runs the CI steps, gitleaks and the full Playwright suite on the Mac and writes the commit status `local-gate` only for a clean, pushed tree, on the exact commit it tested. A change to only `docs/**` and `*.md` runs the format check and gitleaks; everything else, content and audio included, runs everything. Agents can't write the status by hand, and leads can't start the hosted workflow (bash guard). GitHub runs `ci` and `e2e` only on demand before a release (A16); there is no hosted run at the end of a night, so the orchestrator runs the full local gate once on `main`'s tip at the end of a run. The hosted workflow keeps cheaper classes for docs-only and content-only pull requests in case its triggers are switched back on. **2026-10-02** | No hosted minutes per PR instead of about 45, and about 17 per release. Given up: the second opinion from a clean Linux machine on every PR. A Linux-only problem, or two PRs that are green alone and break together, shows at the end-of-run gate or the release run, not on the PR. |
