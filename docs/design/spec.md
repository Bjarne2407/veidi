# Design decisions

Final look, agreed 2026-09-29, extended 2026-09-30. Handoff from the design
session to the build.

The references are `mockups/round-5.html` for every screen (working, in light and
dark, at phone, tablet and desktop size) and `mockups/round-6.html` for how it
feels: the living penguin, the flower session meter, kannel sounds and the
link preview. When this file and the HTML disagree, the HTML wins, and this
file gets fixed. `mockups/round-1.html` (three directions), `round-2.html` (B
picked), `round-3.html` (all screens, phone only) and `round-4.html` (three
sizes) are kept for history.

## Name

**Veidi**, Estonian for "a bit, a little": a little Estonian every day.
Say it VAY-dee. Chosen for its soft sound, which fits the calm, rounded
look. The penguin stays unnamed for now; it can offer "Veidi veel?" ("A
bit more?") on the summary's keep-going button.

Tagline: "A little Estonian, every day." Wordmark: "Veidi" in Schibsted
Grotesk 800, sentence case.

Domain: veidi.app, to be registered at Cloudflare Registrar (DNS at Cloudflare; plan 19). The app
runs on Cloudflare Workers with veidi.app as the Worker's custom domain;
the other records are for email: mailbox.org's (MX, SPF, DKIM) and Brevo's (DKIM), one shared SPF record and DMARC (A6). veidi.ee (free on 2026-09-29) is
left for later, if the app takes off.

Checks on 2026-09-29 (not legal advice):
- Estonian business register: no company named Veidi. Names containing it
  (Veidi valgust OÜ, design; Veidigi OÜ, real estate; Veidiko, property)
  are in unrelated fields.
- TMview: no EU or Estonian VEIDI mark in any class. Exact VEIDI marks
  exist only in China (classes 11 and 42). Sound-alike VAYDI: Mexico,
  India, Turkey, Argentina only.

Rejected along the way: Natuke (natuke.ee is an active shop), Rukki (Rukki
OÜ, taken domains), Floestep (sounds like Flowstep, an Estonian software
trademark), Tibuke (romantic connotation), Algaja (sounds hard).

## Direction

Variation B, "Jää": calm and Nordic, but friendly. Centred layouts, soft
tinted panels instead of lines, filled buttons, answer feedback in a bottom
sheet. The rukkilill (cornflower) is the one accent and doubles as the
gamification: the streak is a flower that gains a petal per day.

Chosen over A (serif, hairlines, scarf penguin) and C (italic serif, screen
tints, line penguin). A mix of B with A's penguin was tried and dropped.

Rules that follow from it:
- The Estonian text is the largest thing on every exercise screen.
- One accent colour. Correct is cornflower, never green.
- Panels, not borders. Borders only on inputs and the stats row.
- No flag colours, no owl, nothing that reads as Duolingo.

## Colour

All colours are CSS variables on `:root`. Dark mode follows the system
(`prefers-color-scheme`), with `data-theme="light|dark"` on `<html>` as a
manual override.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--paper` | `#F5F6F2` | `#121A2B` | Page background. Cool off-white, not cream |
| `--paper-2` | `#ECEEE9` | `#1A2439` | Panels, tiles, phrase rows, segmented control |
| `--paper-3` | `#E2E5E1` | `#222E47` | Panel on panel, meter track, ice floe |
| `--ink` | `#1C2B4A` | `#E6E9EF` | Text, primary button |
| `--ink-2` | `#4A5670` | `#A9B2C4` | Secondary text |
| `--ink-3` | `#7C8599` | `#737E95` | Hints, placeholders, labels |
| `--rule` | `#D6DAE0` | `#2A3550` | Input borders, empty petals, tile edge |
| `--brand` | `#4568CF` | `#8DA6F2` | Rukkilill. Main button, correct, progress |
| `--brand-ink` | `#FFFFFF` | `#0F1626` | Text on brand |
| `--brand-soft` | `#E1E8FA` | `#223262` | Grammar note, correct sheet, own dialogue lines |
| `--almost` | `#8F610E` | `#E4B660` | Typo ("almost") and weak skills |
| `--almost-soft` | `#F5ECD9` | `#3A2F1A` | Typo sheet |
| `--wrong` | `#A93847` | `#F0909B` | Wrong answer |
| `--wrong-soft` | `#F6E1E3` | `#40212A` | Wrong sheet, missed sound-drill option |
| `--scrim` | `rgba(28,43,74,.38)` | `rgba(5,9,18,.6)` | Behind bottom sheets |

Penguin colours:

| Token | Light | Dark |
|---|---|---|
| `--pg-body` | `#1C2B4A` | `#3A5189` |
| `--pg-belly` | `#FBFBF8` | `#E9ECF2` |
| `--pg-beak` (beak and feet) | `#E0A43A` | `#E8B557` |
| `--pg-eye` | `#1C2B4A` | `#121A2B` |

The penguin's flower uses `--brand`.

## Type

One family: **Schibsted Grotesk** (Google Fonts, weights 400 500 600 700
800, Latin Extended, so õ ä ö ü š ž are covered). Load it with `next/font/google`.

Scale (rem): 0.75, 0.875, 1, 1.25, 1.5, 2, 2.5, 3.

| Role | Size | Weight | Notes |
|---|---|---|---|
| Summary / welcome headline ("Homseni!", "Tere!") | 2.5rem, 4rem on first visit | 800 | letter-spacing -0.02em |
| Screen title ("Asking yes-or-no questions") | 2rem | 700 | -0.02em |
| Prompt, typed answer, sound-drill word | 1.5rem to 2rem | 600 to 700 | -0.01em |
| Estonian phrase in lists and dialogue | 1.25rem | 600 | |
| Body | 1rem | 400 | line-height 1.5 |
| Secondary, English translation | 0.875rem | 400 | `--ink-2` |
| Hints, footer links | 0.75rem | 400 to 600 | `--ink-3` |

Sentence case everywhere. No all-caps labels.

## Spacing and shape

- Spacing on a 4 px grid: 4, 8, 12, 16, 24, 32, 48. Screen gutter 16 px,
  24 px on text-heavy screens.
- Radii step up with size: `--r-sm` 12 (quote), `--r-tile` 14 (tiles,
  letter keys, code boxes), `--r-btn` 18 (buttons, segmented control),
  `--r-md` 20 (inputs, phrase rows, options, units), `--r-lg` 28 (panels,
  sheet top corners), `--r-pill` 999 (chips, streak badge).
- No drop shadows in the UI. Depth comes from `--paper-2` / `--paper-3`.
  The one exception is the word tile's 3 px bottom edge, so it looks
  tappable.
- Touch targets at least 44 px.

## Responsive

Mobile first. Two breakpoints, the Tailwind defaults:

| Size | Width | Tailwind |
|---|---|---|
| Phone | up to 767 px | base styles |
| Tablet | 768 to 1023 px | `md:` |
| Desktop | 1024 px and up | `lg:` |

The design file uses container queries (`@container screen`) only so that
phone, tablet and desktop previews can sit on one page. The app uses the
same widths as normal media queries (`md:`, `lg:`).

Layout rules by screen type:

Tablet (changed in round 5): every overview screen keeps the phone layout,
bigger and centred in one column, max `--w-tablet` 600 px. Headlines,
penguin and Estonian text go one step up the type scale. Two columns are
for desktop only.

| Screens | Phone | Tablet | Desktop |
|---|---|---|---|
| Exercises (tiles, typing, gap, dictation, drill) | Full width. Check full width right under the answer, no letter bar (UX10, **2026-10-03**) | One centred column, max `--w-exercise` 560 px. Letter bar and Check in one row right under the answer. Feedback is a bar across the bottom, its content aligned to the column, Continue on the right | Same as tablet |
| Forms (save progress, code) | Full width | Centred column, max 440 px | Same as tablet |
| First visit | Stacked | Phone layout, bigger, centred vertically | Penguin left, words and buttons right |
| Home | Stacked | Phone layout, bigger | Greeting and minutes picker side by side as two panels, max `--w-page` 1040 px |
| New lesson | Stacked | Phone layout, bigger | Grammar note left (sticky), phrases right. "Practise these" bottom right |
| Summary | Stacked | Phone layout, bigger, centred vertically | Sleeping penguin panel left, streak, stats and buttons right |
| Dialogue | Full width | Reading column, max `--w-reading` 640 px | Same as tablet |
| Progress | Stacked | Phone layout, bigger | Streak, stats and weak skills left, units right, footer across |
| Report a mistake, other sheets | Bottom sheet | Bottom sheet at column width | Centred dialog, max 480 px |

Navigation:
- Phone and tablet: the home app bar has the wordmark, the streak badge
  and a Progress icon. Progress has a back arrow.
- Desktop: one app bar on home and progress with the wordmark, text links
  "Today" and "Progress", and the streak badge.
- Exercises have no app bar at any size, only close, the session meter and
  the report flag. The meter is capped at 640 px wide.

Keyboard (desktop, and tablets with a keyboard):
- Enter checks the answer, Enter again continues. Same for word tiles.
- Sound drill: 1 and 2 pick an option (small key badges on the options),
  Enter continues.
- Esc closes the report dialog.
- A one-line hint under each exercise shows the keys, desktop only.

## Tailwind and shadcn/ui

Keep the variables above in `globals.css` and point Tailwind and shadcn at
them. With Tailwind v4:

```css
@theme inline {
  --color-paper: var(--paper);
  --color-paper-2: var(--paper-2);
  --color-paper-3: var(--paper-3);
  --color-ink: var(--ink);
  --color-ink-2: var(--ink-2);
  --color-ink-3: var(--ink-3);
  --color-rule: var(--rule);
  --color-brand: var(--brand);
  --color-brand-ink: var(--brand-ink);
  --color-brand-soft: var(--brand-soft);
  --color-almost: var(--almost);
  --color-almost-soft: var(--almost-soft);
  --color-wrong: var(--wrong);
  --color-wrong-soft: var(--wrong-soft);
  --font-sans: 'Schibsted Grotesk', system-ui, sans-serif;
  --radius-tile: 14px;
  --radius-btn: 18px;
  --radius-md: 20px;
  --radius-lg: 28px;
}
```

shadcn's own variables map onto ours:

| shadcn | ours |
|---|---|
| `--background` | `--paper` |
| `--foreground` | `--ink` |
| `--card`, `--muted`, `--secondary` | `--paper-2` |
| `--muted-foreground` | `--ink-2` |
| `--primary` / `--primary-foreground` | `--ink` / `--paper` |
| `--accent` / `--accent-foreground` | `--brand-soft` / `--ink` |
| `--destructive` | `--wrong` |
| `--border`, `--input` | `--rule` |
| `--ring` | `--brand` |
| `--radius` | 20px |

Decided 2026-09-30 (UX6 in `docs/decisions.md`): our brand colour is
`--brand`, `--brand-ink` and `--brand-soft`. shadcn keeps `--accent` for
its hover tint, set to `--brand-soft`. The mockups still use the old
names `--accent`, `--accent-ink` and `--accent-soft`; read them as the
brand tokens.

## Components

| Component | Notes | Seen in |
|---|---|---|
| Wordmark | Small 7-petal flower plus "Veidi" in 800 weight, 1.25rem | App bars, first visit |
| App bar | Wordmark left. Right: streak badge and Progress icon (phone, tablet) or "Today" and "Progress" text links plus streak badge (desktop) | Home, progress, first visit, forms and summary on bigger screens |
| Key badge | Small outlined key cap (1, 2, Enter) for shortcut hints | Exercises, desktop only |
| Button | Primary (ink), accent (cornflower, the main action on a screen), quiet (text only). Full width at the bottom of a screen. 15 px vertical padding, `--r-btn`. Disabled at 35% opacity | Everywhere |
| Top bar | Close, session meter, report flag. Meter is 8 px, `--paper-3` track, accent fill | All exercises |
| Prompt panel | `--paper-2`, `--r-lg`, penguin peeking over the top edge (52 px). Label in `--ink-3`, prompt below | Tiles, card, gap, dictation, drill |
| Answer box | 2 px `--rule` border, `--r-md`, centred text, two lines, growing to four for a long answer (UX10). Border turns accent on focus, then accent / almost / wrong after checking | Typing card, dictation |
| Gap input | Inline in the sentence, 3 px bottom border only | Fill the gap |
| Letter bar | õ ä ö ü, 52 × 44 tiles on `--paper-2`, in one row with Check right under the answer. Inserts at the caret. Not on a touch screen, whose keyboard has the letters (UX10, **2026-10-03**) | Every typed exercise, mouse pointer only |
| Feedback sheet | Slides up from the bottom over the keyboard. Soft background by state, round badge (check, dash, cross), title, the answer with wrong letters marked, Continue | Every exercise |
| Word tile | White on paper with a 2 px `--rule` ring and a 3 px bottom edge. Placed tiles leave an empty slot in the bank | Word tiles |
| Sound-drill option | Two big `--paper-2` cards, word plus English. Right pick fills with accent, wrong pick goes `--wrong-soft` and the right one gets an accent ring | Sound drill |
| Audio button | Round 44 px, speaker icon, and a second "slow" button beside it. 72 px accent version for listening exercises. Waves pulse while playing | Lesson, dictation, drill |
| Phrase row | `--paper-2` row, Estonian 1.25rem / 600, English below, audio buttons on the right | New lesson |
| Grammar note | `--brand-soft` panel. Before and after sentences with the new word in an accent chip | New lesson |
| Segmented control | 4 options on `--paper-2`, selected one filled accent. Number big, unit small | Home |
| Streak badge | Pill with a small flower and the day count | Home |
| Streak flower | 7 petals, filled ones accent, empty ones outlined in `--rule`, ink centre. One petal per day this week | Summary, progress, units |
| Stats row | Three columns in a 2 px `--paper-2` outline | Summary, progress |
| Unit row | Flower badge (petals by how steady the unit is), name, unit number, percent or "Done". Locked units show a lock and the unlock rule | Progress |
| Skill meter | 6 px bar in `--almost` | Progress |
| Dialogue line | Chat bubble. Other speaker `--paper-2` on the left, learner `--brand-soft` on the right, English under the Estonian, a ring on the line being played | Dialogue |
| Code input | 6 boxes, 58 px high, one hidden `inputmode="numeric"` `autocomplete="one-time-code"` input. Checks itself on the 6th digit | Save progress |
| Bottom sheet | `--paper`, handle, 28 px top corners, scrim behind. Use shadcn's Drawer or Sheet | Report a mistake |
| Chips | Single-select, 2 px `--rule` border, selected one gets accent border and `--brand-soft` fill | Report a mistake |
| Footer links | 0.75rem underlined in `--ink-3`: Report a mistake, Privacy, Impressum (home) / Delete my data (progress), then the Neurokõne credit and content disclaimer | Home, progress |

The keyboard in the mockups is the phone's own. Only the letter bar is ours.

## Penguin

A chunky upright capsule with a heart-shaped white face that runs into the
belly, big dot eyes with a highlight, a small rounded ochre beak, ochre
feet, and a rukkilill on its head. Flat colours only, no outlines, so it
reads at 24 px. It must not drift towards Tux (no pear shape), Pingu or
anything owl-like.

Source: the `penguin(pose)` function in `mockups/round-3.html`. It draws a
100 × 100 SVG from the CSS variables above, so it follows dark mode on its
own. Port it as a React component `<Penguin pose="…" />`.

| Pose | Look | Where |
|---|---|---|
| `neutral` | Dot eyes, flippers down, flower on head | First visit, prompt panels, app icon |
| `happy` | Closed ^ ^ eyes, both flippers up | Home, after a correct answer, "Report sent" |
| `encourage` | Holds the flower up in one flipper and waves it | Save progress, after a typo |
| `asleep` | Closed eyes, flower tipped over, two z's floating, gentle breathing | Session summary ("come back tomorrow") |

Sizes in use: 52 px (prompt panel), 96 to 120 px (screens), 168 px (first
visit). App icon: neutral penguin on `#E1E8FA` or `#1C2B4A`, penguin about
80% of the tile. The PWA manifest needs PNG exports (192, 512 and a
maskable 512 with extra padding). They aren't made yet.

Later, for gamification: more poses (holding a full flower for a finished
unit, a bouquet for a full month), all in the same flat style.

## Motion and feedback

- Easing `cubic-bezier(.22,.8,.3,1)` for everything. Durations 160 ms
  (press), 280 ms (sheet, state change), 600 ms (slow).
- Buttons and tiles scale to 0.98 or drop 2 px when pressed.
- **Correct:** sheet slides up in `--brand-soft`, the check badge pops
  (scale 0.6 → 1.08 → 1, 420 ms), answer border turns accent, penguin
  switches to happy. Vibration 12 ms on Android.
- **Typo:** same sheet in `--almost-soft`, penguin encourages, the wrong
  letters are marked. It counts as right.
- **Wrong:** answer box nudges sideways once (-6 px, +4 px, 320 ms), sheet
  in `--wrong-soft` with the right answer and what you wrote. Vibration
  20-60-20 ms.
- Placed word tiles pop in (260 ms).
- Idle motion only on the penguin: a slow flower wave (1.6 s) in
  `encourage`, breathing (4 s) and fading z's (3 s) in `asleep`.
- `prefers-reduced-motion`: all animation and transitions drop to
  instant. Vibration stays, because it's feedback rather than decoration.

## Copy

- Sentence case, plain verbs, the button says what happens ("Send code",
  "Practise these", "Start 10 minutes").
- A little Estonian in headlines where the meaning is obvious or
  translated beside it: "Tere!", "Tere tagasi!", "Homseni!", "Õige!".
  Everything that explains something is in English.
- Errors and wrong answers state the fact and the fix, never apologise:
  "Not quite. The answer is …".

## Round 5 (agreed 2026-09-30)

`mockups/round-5.html` is round 4 plus polish and gamification. Each new screen is
tagged Beta (ships Friday) or After beta.

Beta:
- Home: a settings button in the app bar and a word of the day (a word from
  a unit the learner has started, with audio). Home scrolls on small phones.
  The footer's "Donate" becomes "Impressum" (no donations, see PLAN).
- Summary: today's petal blooms (`bloom`, 900 ms, scale from the petal
  base) and the stats count up (900 ms, ease-out cubic), once when the screen
  opens. Keep-going button reads "Veidi veel? Keep going".
- Settings: usual length, sounds, auto-play, vibration, theme (Auto / Light
  / Dark), account, download my data, delete my account, about links,
  version and credits. Groups are `--paper-2` panels, rows split by a 2 px
  `--paper` line. New component: switch (52 × 32, accent when on).
- Loading skeleton (home shapes, pulsing, only after 300 ms), offline pill
  in the exercise top bar, "End the session?" sheet, not-found page ("Seda
  lehte pole"), day-one empty states on progress.
- iPhone install sheet: three steps, shown once in iPhone Safari after the
  first session.
- Manifest icons 192, 512, maskable 512 (penguin inside the 80% safe
  circle), favicon, and a splash (penguin plus wordmark on `--paper`).
- Hover states on pointer devices only, mixed from existing tokens.

After beta:
- Tab bar (Today, Progress, Stamps) on phone and tablet; desktop gets a
  third nav link.
- Meadow on progress: one cornflower per finished unit, the unit in
  progress shows its petals, locked units are seeds.
- Ice floe: one per full week, hold two, a missed day uses one
  automatically. Shown next to the streak and as a notice on home.
- Stamp book: 88 × 110 stamps with a perforated edge (paper dots on an
  11 px grid). Locked stamps are grey and say how to earn them.
- Unit finished screen ("Valmis!"): the one loud moment, seven petals burst
  out once (1.2 s).
- Weekly recap: a 4:5 card for the share sheet, numbers only.
- Winter: from 1 December a scarf on the penguin and slow snow on home
  (new token `--snow`, date-driven).
- New poses: `proud` (big flower held up), `bouquet` (three flowers), and a
  `+scarf` modifier for any pose.

## Round 6: feel (agreed 2026-09-30, ships in the beta)

`mockups/round-6.html`. Four things that make the app feel made by a person. The
look stays as in round 5.

**Living penguin.** Every penguin on an exercise or the first-visit screen
is alive; decorative ones (summary, icons) are not.
- Eyes: the neutral eye dots sit in a `pg-pupils` group inside a
  `pg-eyes` group. Pupils move up to 2.4 units (of the 100-unit viewBox)
  towards a target, 140 ms ease-out. Target, first match wins: a glance
  the app asks for (a placed word tile, 600 ms), the end of the typed
  answer while the answer box has focus, the pointer if it moved in the
  last 3 s and is near the screen, otherwise a random idle glance every
  1.5 to 4.5 s.
- Blink: every 1.8 to 4.2 s, 45% chance, `pg-eyes` scales to 0.12 height
  for 130 ms. One blink in five is a double blink.
- Tap: a quick squash (`boing`, 420 ms), a speech bubble with an Estonian
  word and its English (2 s), a soft kannel note, and the word spoken if
  the phone has an Estonian voice. In the build the words come from units
  the learner has started. Not while the feedback sheet is open.
- Five taps within 1.6 s: the head flower falls to its feet and climbs
  back (2.8 s), bubble "Oih!" (Oops!), three falling notes.
- New pose `cover`: both flippers over the eyes. Replaces `neutral` after
  a wrong answer. Right answer stays `happy`, typo stays `encourage`.

**Flower session meter.** Replaces the grey bar in the exercise top bar.
- A 5 px stem (accent fill on `--paper-3`, 600 ms width transition) and a
  34 px bud at its end. The bud has 7 petals; the number open is the
  session progress times 7, rounded down (time for timed sessions, cards
  for open ones). A newly opened petal uses `bloom`.
- Session end: the bud flies to the streak flower on the summary (1.1 s
  after a 350 ms pause, an arc up and over, spinning, easing
  `cubic-bezier(.45,0,.2,1)`), lands as today's petal with `bloom`, the day
  count pops, and a four-note chord plays.

**Kannel sounds.** The kannel is the Estonian zither.
- Karplus-Strong plucked string made in the browser (Web Audio): a
  softened noise burst into a delay line with averaging, damping 0.997,
  low-pass at 3.6 kHz, gain 0.28. One buffer per pitch, rendered once.
  No audio files.
- Scale: D E F♯ A B over two octaves (D4 to A5). Each right answer in a
  row plays the next note up; a wrong answer plays a low muted D3 and
  resets the run. Typos count as right.
- Web Audio starts on the first tap (browser rule). The Sounds switch in
  Settings turns it off, default on. Kept in `localStorage` with the other
  device settings.
- Check on an iPhone with the silent switch on before Friday.

**Link preview.** One Open Graph image, 1200 × 630, on every page.
- `--brand-soft` light background, "Veidi" wordmark in 800 at about 13%
  of the width, "A little Estonian, every day. Made in Tartu.", a
  "veidi.app" pill, the `encourage` penguin in front of a large faint
  cornflower. Fixed light colours, never dark mode.
- Title "Veidi: a little Estonian, every day". Description "Free. A few
  minutes a day. No sign-up to start."
- Export it as a static `public/og.png` from the design, no image
  generation at runtime.

**Reduced motion.** Blink, idle glances, the flower drop and the flight
turn off; the petal and the day count update in place. The eyes still
follow the pointer and the answer, because that responds to what the
learner does.

**Build notes.** `<Penguin pose alive />` as one component; one shared
`pointermove` listener and one `requestAnimationFrame` loop for all live
penguins, skipping penguins off screen. Sound in one `src/client/sound.ts`.

Layout fix found in round 6, also applied to round 5: on the word-tile
screen the exercise body must not shrink below its content
(`flex: 1 0 auto`), or the spacer under it covers the lower tiles and
swallows taps.

## Still open

- A name for the penguin. Idea: let the beta group vote.
- Unit names, dialogue and numbers in the mockups are placeholders until
  the curriculum pipeline delivers.
- App icon PNG exports (designed in round 5, exported during the build).
