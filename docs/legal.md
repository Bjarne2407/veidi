# Legal

Not legal advice. Researched 2026-09-29 (German and Estonian law).

**Status, 2026-12-03:** the Impressum, the privacy policy, "download my
data" and account deletion shipped with the beta. The checkboxes below are
the plan from September 2026 and were not ticked afterwards. Nothing under
"Before going public" was needed, because there was no public launch (P3).

Which law: German. Bjarne is established in Germany (registered address
there); a semester in Tartu is not an establishment. Estonia's
Information Society Services Act only covers economic activity, and a
German Impressum would satisfy it anyway. GDPR applies in both phases (no
household exemption for an app used by others); the competent authority is
the data protection authority of Bjarne's German Land.

**Before Friday (friends phase):**
- [ ] **Impressum** (§18 (1) MStV, §5 DDG as a precaution; no §18 (2) block, L10): full name,
      a private address in Germany (kept out of git, L10),
      hello@veidi.app. No phone needed.
- [ ] **Privacy policy** (GDPR Art. 13): controller and contact; per
      purpose and legal basis: account, login codes, learning events incl.
      typed answers (6(1)(b)), security logs and abuse prevention (6(1)(f)),
      admin statistics and reports (6(1)(f)); recipients Cloudflare, Neon,
      Brevo, mailbox.org (the hello@ inbox); US transfer only for the app host if it's a US company (EU-US
      Data Privacy Framework); retention
      (see `docs/architecture.md`, Retention); rights (Arts. 15–21, objection, complaint to an
      authority); email required for an account; no automated decisions;
      session cookie and local storage.
- [ ] Accept/download the DPAs of the app host, Neon and Brevo. If the host
      is a US company, check it as "Active" on dataprivacyframework.gov. Check Neon's DPA and
      DPF status (US parent Databricks).
      2026-10-01: the standard texts are linked in `docs/legal/agreements/`.
      Cloudflare's and Brevo's apply through their terms.
      2026-12-03: Cloudflare, Inc. and Databricks, Inc. (with Neon, LLC as a
      covered entity) are "Active" on the DPF List for the EU-U.S. DPF, its
      UK Extension and the Swiss-U.S. DPF
      (<https://www.dataprivacyframework.gov/list>). Not signed during the
      beta, a known gap: the Databricks DPA (its text speaks of signing) and
      mailbox.org's AV-Vertrag.
- [ ] One-page record of processing (Art. 30).
- [ ] Working "delete my account" and "download my data" (plan 08).
- [ ] Footer: content partly AI-generated, may contain errors.
- [ ] No third-party requests from the page: fonts via `next/font` (self-
      hosted at build), no CDNs, no embeds. Only strictly necessary
      storage, so no cookie banner (§25(2) Nr. 2 TDDDG).
- [ ] Name and look: no "Duolingo", no owl, no University of Tartu or ESN
      logos.

**Before going public:**
- [ ] **Terms**: 16+, free, no right to availability, may be discontinued,
      acceptable use, content may contain errors and is not a certified
      course, liability limited to intent and gross negligence as far as
      legally permitted.
- [ ] Breach runbook, one paragraph: 72 hours to the authority, when to
      tell users, keep a record.
- [ ] Server logs kept 30 days at most (Workers Logs: 3 days, L9).
- [ ] Backups: decide on Neon Launch with daily snapshots (A2).
- [ ] Error monitoring with a free hosted tool (L9); name it in the privacy
      policy before it goes live.

**Not applicable now:** BFSG accessibility law (private, free, no consumer
contracts). AI Act Art. 50 (pre-generated exercises aren't "matters of
public interest"; a live AI tutor later would need an "you are talking to
an AI" notice). A data protection officer.

**Later, only if it outgrows a private project** (not a topic now): Options: stay a private individual (free, personal
liability); a German non-profit e.V. (7 founders, ~€100–300, outlives him,
fits rotating Erasmus cohorts); hand it over to the university or ESN.
A UG/gGmbH or an Estonian OÜ is too much overhead for a free project. If
monetized: Gewerbeanmeldung, Kleinunternehmer rule (§19 UStG), full §5 DDG
and consumer law, and a paid hosting plan if the
free plan's terms require it.
