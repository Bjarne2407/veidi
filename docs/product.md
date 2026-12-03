# Veidi

**Status, 2026-12-03:** an invite-only beta since October 2026, no public
launch, shut down at the end of January 2027 (P3). The rest of this file
is the plan as it was written in September 2026. Why each choice was made
is in `docs/decisions.md`.

**Veidi** (Estonian for "a bit, a little"), at veidi.app. A free web app (no
donations, no ads) that teaches Estonian A1 and A2 to English speakers in an
efficient, practical way: short daily sessions, a calm phone-first UI, and a
schedule that adapts to the learner. First audience is the Erasmus students
in Tartu, shared in their WhatsApp group (300+ people).
It is a rebuild of Bjarne's earlier single-user app (not in this repo),
which only runs on one machine and is written for one German learner.

## Milestones

**Beta, Fri 2 Oct** (Bjarne + 10–20 friends):
- Session flow as today: pick minutes (5, 10, 15 or open, default 10,
  remembered), learning steps, due reviews, new
  lesson (grammar note, sound drill, phrases with audio, recall), leftover
  practice, shadowing.
- First visit: no picker, "Start" goes straight into lesson 1, then the
  "save your progress" prompt, skippable on the first day (also when the
  guest ends that first session early). From the next
  day (4 am rollover) it's a gate: sign up to keep learning (A4).
- Session end: shadowing, then a summary with the streak, "come back
  tomorrow", and a quiet "keep going" button.
- FSRS-6 via `ts-fsrs`, planner ported from `app/model.mjs` unchanged in
  behaviour (except the capacity floor below and at most one new lesson
  per timed session, P4), recording rewritten as an event reducer.
- Adaptation as in the old planner: FSRS per card, speed-based Easy, new
  lessons only when the reviews fit the learner's measured daily capacity,
  unit gate (70% of the previous unit stable), leftover time on the weakest
  tags, exercise type and sound contrast, leeches with last wrong answers.
  One change to the port: the daily capacity floor drops from 10 to 5
  minutes, so 5-minute learners don't get more new lessons than they can
  review.
  A second change is the lesson floor: after 5 practised days without a
  new lesson, the next session starts with one, even when the unit gate
  or the load check would hold it back (P4).
- New cards are first built from tapped word tiles (with 2–3 wrong tiles
  from the same lesson mixed in), typed once they settle; review cards
  rotate between gap fill, the whole phrase and dictation (P15).
- Buttons for õ ä ö ü above the keyboard.
- Progress page (streak, cards, coverage by unit, weakest skills).
- A1 complete: units 1–12 for English speakers, from the curriculum
  pipeline.
- Guest start, email code login, delete account.
- Report button on every phrase and a Feedback entry, email to Bjarne per
  report.
- Admin page `/admin`, all five parts in the beta (P10), built in this order:
  1. Access: invite only ↔ public switch, live without a deploy; invite
     links with a label, one person each, revocable, shows who joined.
     Without a link: "This is a closed beta" plus "Log in".
  2. Reports inbox: open first, phrase, category, note, context, "mark
     resolved".
  3. Users: invite label or email, guest/saved, joined, last active,
     streak, days active, answers, current unit. Delete and ban.
  4. Analytics: tiles (users, active today, active 7 days, answers today,
     open reports), funnel (invited → started → lesson 1 done → saved →
     back next day → active after 7 days), daily active users chart for
     30 days.
  5. Content quality: phrases with the highest error rate (5+ attempts),
     lesson drop-off.
  Not on Friday: cohort charts, user-state model, CSV export, impersonation.
  Reworked after the beta start into a control room with an overview page
  (UX9, plans 45 to 47); the five parts stay.
- Credit and disclaimer in one wording (P16): "Phrases are written with AI
  help and checked automatically, not by a native speaker. Please report
  mistakes." and "Audio: Neurokõne by TartuNLP, University of Tartu". First
  visit, the home and progress footers, and Settings > About.
- Impressum and full privacy policy from day one, also for the friends
  phase (Bjarne's call: as official as possible). Terms: see `docs/legal.md`.
  `noindex` on all pages while invite-only.
- Look as in `docs/design/spec.md`; `docs/design/mockups/round-5.html` is the reference
  for every screen. Only screens tagged Beta there ship Friday. Vibration
  on Android.
- Feel as in `docs/design/mockups/round-6.html` (spec in `docs/design/spec.md`, "Round
  6"): the living penguin (eyes follow, blink, tap to talk, five-tap
  flower drop, covers its eyes on a wrong answer), the flower session
  meter that flies into the streak at the end, kannel notes for right
  answers (synthesized, no audio files, Sounds switch in Settings), and
  the link preview image for the group chat. Device settings (sounds,
  auto-play, vibration, theme) stay in `localStorage`.
- Works on a phone first. Tested on iOS Safari and Android Chrome.

**Public launch, ~9–16 Oct:**
- Legal pages already live since the beta; review them for public use.
- Fixes and content corrections from the beta.

**After:** A2 units weekly through the same pipeline.

Beta polish in `docs/design/mockups/round-5.html` (tagged Beta there): settings,
loading, offline, leave-session, not-found and empty states, the iPhone
install sheet, manifest icons and splash, summary bloom and count-up.

Later, gamification that fits the calm look, drafted in `docs/design/mockups/round-5.html`
(tagged After beta): meadow, ice floes (streak freeze), stamp book, unit
finished screen, weekly recap card to share, winter penguin. More feel,
proposed but not drafted: words lighting up in time with the audio,
shared-element transitions between screens (View Transitions API), a
background that follows the time of day in Tartu, drag-and-drop word
tiles, left-aligned headlines on home and progress, small Easter eggs (a
garland on 24 February). Build order follows beta feedback. Out (maybe later, only if people use it):
placement test or "test out of a unit", leaderboards, XP, friends,
reminders/push, native apps, user-editable content, analytics
beyond the admin page.

## Risks

- **Content errors.** Grammatical but unnatural phrases are the likely kind,
  and validation can't catch those. Mitigation: disclaimer, report button,
  admin error-rate list, fix quickly.
- **Too much content for Wednesday.** 12 units, 5 of them new, in the same
  days as the app. Friends won't reach unit 8 before ~day 20, so units 8–12
  can slip into the beta week without anyone noticing.
- **More polish for Friday** (round 5 Beta screens plus round 6). If
  Thursday runs short, cut in this order: the five-tap flower drop, the
  flower's flight (the meter stays), the iPhone install sheet. The living
  eyes, the kannel notes and the preview image stay, they are the first
  impression.
- **Friday slips on Bjarne's tasks**, not on code. Accounts and Brevo DNS
  on Wednesday are the critical path: Brevo can need a manual activation,
  and login doesn't work before the domain is verified.
- **Hosting found late.** The hosting gate moved from day one to Wed/Thu,
  so a Workers problem shows up closer to Friday. Mitigation: every PR
  builds with OpenNext in CI and 14 runs the OpenNext preview, so most
  Workers issues surface overnight; Railway needs no code changes.
- **Content runs out** for daily users after A1. Weekly A2 units.
- **Personal liability** as a private operator. Low for a free app with
  honest disclaimers. Terms were planned for the public launch, which
  didn't happen (P3).
- **Neurokõne API goes away** or rate-limits. Audio is pre-generated and
  served as static files, so the app keeps working. New audio can come from
  the MIT-licensed model run locally.
