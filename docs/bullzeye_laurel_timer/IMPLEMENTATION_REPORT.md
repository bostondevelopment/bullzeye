# The laurel countdown — implementation report

Built on branch `v6-design`, on top of the approved immersive layout. **Nothing has been deployed.**

Checkpoints taken before any of this work:

- `pre-laurel-timer` — the tree as committed (`1748756`)
- `checkpoint-laurel-timer` — a dangling commit holding the whole working tree, tracked and untracked

---

## 1. What is there now

| File | What it is |
| --- | --- |
| `src/domain/countdown.ts` | The rules: duration, thresholds, the reading, the state, the sand level. Pure, node-testable. |
| `src/client/state/useCountdown.ts` | The clock itself: a deadline, a frame loop, an alarm for hidden tabs. |
| `src/client/components/LaurelTimer.tsx` | The emblem: three painted shells, the glass, the sand, the live digits, the announcements. |
| `src/styles/timer.css` | Its look, its states, its animation, and where it sits at every width. |
| `src/client/screens/TimerQaScreen.tsx` | The QA page at `#timer-qa`: every state side by side, at three sizes, with and without the paintings. |
| `scripts/art/build-timer-art.py` | The asset pipeline that turns the supplied crops into what ships. |
| `scripts/art/capture-timer.ts` | The screenshot run that produced `implemented/`. |
| `src/client/ui/art/ui_timer_*.webp` | Five shipped images (77.3 KB in all). |

Touched: `src/client/App.tsx`, `src/client/screens/AskScreen.tsx`, `src/client/components/chrome.tsx`,
`src/client/main.tsx`, `src/styles/main.css`, `src/styles/tokens.css`, `biome.json`, `.claude/launch.json`.

**The one place to change the timing** is `COUNTDOWN` in `src/domain/countdown.ts`:

```ts
export const COUNTDOWN: CountdownConfig = { durationMs: 30_000, warningSeconds: 10, urgentSeconds: 5 };
```

Everything else — the colours, the sand, the announcements, the tests — reads from it.

---

## 2. The artwork

### Used, after repair

`assets/normal_blank.png`, `warning_blank.png`, `urgent_blank.png` — the wide plaque, the laurels and the
compact hourglass bay, which is the approved composition. Two defects had to be fixed before they could ship:

1. **Ghost numerals.** The numeral inset had been painted over with flat `rgb(35,23,14)`, but the bottoms of
   "0:30" survive on rows 112–114 (x ≈ 125–240) of all three blanks as three pale arcs. Behind live text they
   read as smudges under the digits. Fixed by interpolating rows 111–115 between the clean rows 110 and 116.
   Afterwards the brightest pixel in that band is 36, which is the inset's own colour.
2. **A baked hourglass.** The hourglass was painted into the plaque, so it could not move. It is now lifted out
   and the bay behind it rebuilt as a dark alcove, sampled row by row from the bay's own left and right margins
   so the shading still follows the wood.

A 1 px soft shadow fringe (alpha ≤ 12) on the bottom and left edges was trimmed as well.

### Used, as reference only

- `references/approved.png` — the authority for the composition, the laurel colours and the plaque proportions.
- `references/mobile.png`, `desktop_answer.png`, `desktop_result.png` — checked against the real screens.
- `frames/sand_reference_*.png` — read for how the mound should grow; not shipped.
- `spec/timer.json` — the numbers (30 s, 10 s, 5 s, 160 px, 100 px) were taken from it.

### Rejected

- **`assets/sand.svg`.** A flat two-stop gradient on a 100×50 artboard. Against painted wood and painted
  laurels it reads as vector clip-art. The shipped sand is lifted from the supplied painting instead.
- **`assets/*_blank.webp`.** Same pixels as the PNGs but already lossy, so repairing them would have
  compressed twice. The PNGs were repaired and encoded once.
- **`assets/*_reference.png`.** Numerals baked in. Reference only; the brief requires live text.
- **`preview.html`.** A state switcher, not an animation. `#timer-qa` replaces it and shows the real component.

### What ships

| File | Size | What it is |
| --- | --- | --- |
| `ui_timer_normal.webp` | 22.0 KB | Green-and-gold shell, empty bay |
| `ui_timer_warning.webp` | 23.3 KB | Amber shell |
| `ui_timer_urgent.webp` | 23.4 KB | Red-and-orange shell |
| `ui_timer_glass.webp` | 3.7 KB | The painted bell, sand removed |
| `ui_timer_sand.webp` | 3.0 KB | The painted mound alone |

All three shells are in the markup from the first paint and cross-fade between each other, so a state change
never waits on a download.

---

## 3. Placement

Between Score and Streak, in the header that floats over the scene — the emblem is the middle of the three
signs, exactly as in `approved.png`. The logo and Settings keep their corners. On the immersive layout it sits
over the sky, clear of Bully, the target and the arrow's path.

| Width | Emblem | Note |
| --- | --- | --- |
| ≥ 900 px | `clamp(140px, 13vw, 176px)` | Immersive. 150 px max on short laptop windows, so the scene keeps its height. |
| 561–899 px | 128 px | |
| 341–560 px | `clamp(78px, 22vw, 100px)` | Score and Streak stack into a column beside it; the header stays one row. |
| ≤ 340 px | 72 px | |

**A change to the existing header was needed.** On a 360 px phone the four header items want 378 px and have
328 px. Before this work the signs were given whatever was left and simply overran their own paint — at 360 px
the Streak sign's lettering ran out from under the sign and disappeared behind the emblem. The signs now take
their natural width and never shrink; below 440 px the logo and the signs' lettering step down instead, and
below 340 px they step down once more. Measured at 320, 340, 360, 390, 414, 430 and 560 px: no overflow, no
overlap, and the logo is never narrower than 56 px. A second header row was rejected because it pushes
**Lock in guess** off a 640 px-tall phone.

The question, the ruler and **Lock in guess** are untouched.

---

## 4. The hourglass

It is not one picture being stretched. The bay holds three layers:

1. **the painted bell** (`ui_timer_glass.webp`), fixed;
2. **a falling stream**, two SVG strokes with a dashed highlight running at 0.45 s, only while the clock runs;
3. **the painted mound** (`ui_timer_sand.webp`), scaled about its own base by `--sand`.

`--sand` goes from 0.22 to 1 across the question and is written straight to the element's inline style each
frame, so the mound grows without re-rendering anything. Growing a cone about its base is how a real pile
grows, and it keeps every brushstroke of the original painting.

Warning adds a restrained glow. Urgent adds a 1 s breath (scale 1 → 1.035) — well under three flashes a second.
Expiry plays one 0.6 s reaction and stops. `prefers-reduced-motion: reduce` turns off the stream, the breath and
the expiry reaction; the digits and the colours still change.

**One deliberate departure from the static reference.** `approved.png` shows a full mound at 0:30. The brief's
animation section asks for sand "gradually transferring into the lower chamber", so the lower chamber *fills*
as the time runs out: it starts at 0.22 — an empty bell reads as a bare ramp at 160 px — and is full at 0:00,
which is exactly the approved painting at the moment of expiry. Inverting it is one constant (`STARTING_PILE`)
and one subtraction if you would rather it drained.

---

## 5. Timing integrity

The countdown is a **deadline**, not a count of ticks: `performance.now() + 30_000`, read on every frame. It
is monotonic, so changing the system clock does not move it.

- **A background tab keeps counting.** Browsers throttle timers in hidden tabs, so alongside the frame loop
  there is a `setTimeout` alarm set for the deadline, re-armed on `visibilitychange`, `focus` and `pageshow`.
  Come back after the deadline and the shot has already been taken; come back before it and the reading is
  correct for the wall clock, not for the frames that were skipped.
- **No double submission.** Expiry is guarded twice: a per-run flag, and a ref that survives re-renders.
  `lockIn` additionally returns early while a guess is in flight. A lock and the deadline landing together
  produce one receipt — there is a test for exactly that.
- **Nothing runs when it should not.** The clock runs only while a question is open and still accepting a
  guess. Not while the puzzle loads, not while a guess is in flight, not during the shot, the reveal or the
  results.
- **The emblem holds still through the reveal.** A question that ran out keeps its 0:00 and its red laurels
  while the arrow flies, and is wound back only when the next question appears.

### A bug this found, and fixed

Clearing "this question ran out" was first written as an effect. A child's effects run before its parent's, so
the next question's controls read a flag still set from the last one and loosed an arrow the instant they
appeared — every player who ran out of time and pressed **Next question** would have lost the next question
too. Expiry now records *which* question ran out, so "this one is out of time" is true or false in the render
itself, with nothing to clear. (`src/client/App.tsx`)

### What client-side timing cannot do

**This timer does not prevent cheating, and it should not be described as if it does.**

BullzEye is a static site. `src/client/api/transports.ts` runs the whole API inside the page, and the
production build ships the answer bank to the browser. There is no server to issue a deadline, so:

- the answers are already on the player's machine, timer or no timer;
- the page's clock belongs to the player — `performance.now()` can be patched from the console, and so can the
  countdown's own state;
- a determined player can simply read the bundle.

What the countdown does is make estimating the *path of least resistance* for an ordinary player: thirty
seconds is not long enough to look an answer up, and the pressure is visible and constant. That is a design
pressure, not a security control. A server-authoritative deadline would need a server — an endpoint that
issues a question with a signed `deadline`, withholds the answer, and rejects a submission that arrives late.
That is a change to the deployment model, not to this component, and it is not in scope here.

---

## 6. Gameplay left alone

Accuracy scoring, crowd bonuses, ring mapping, daily streaks, the share card, Bully's artwork and rig, the
immersive environment and the existing question and result behaviour are all untouched. **No speed bonus and
no streak multiplier were added.** The timer applies pressure; it does not score.

Practice is timed, the same as the daily, per your correction to the original brief.

---

## 7. Tests

All green, run repeatedly, in parallel and serially.

| Suite | Result |
| --- | --- |
| `npm run lint` (Biome) | clean on everything this work touches |
| `npm run typecheck` (tsc) | clean |
| `npm test` (Vitest) | **244 passed**, of which 22 are new countdown-logic tests |
| `npx playwright test` | **174 passed** across `desktop` and `mobile-360`, of which 40 are new timer tests |
| `npm run build` | clean |

`npm run lint` reports one formatting failure in `src/client/shot/bird9.calibration.json`, an untracked file
created by separate bird-artwork work going on in this repository while this was being built. I left it alone
rather than reformatting someone else's file mid-flight. Everything else passes.

The timer's browser tests cover: counting in step with the clock; the amber and red thresholds, with the
laurels never disagreeing with the digits; stopping dead on lock-in; winding back for the next question and on
the results screen; firing automatically with the guess standing on screen; using a number typed but never
committed; falling back to the last good guess when the box holds nonsense; firing once when a lock and the
deadline land together; a whole round of five expiries still ending after five questions, not four; counting
on through a hidden tab and taking the shot if the time ran out while away; practice being timed too; the
reading being available as text; the threshold announcements, and nothing in between them; the keyboard still
reaching the field and the button; the digits still readable when none of the paintings load; and an axe
sweep (WCAG 2.1 A and AA) of the warning, urgent and expired colours.

The existing accessibility suite sweeps the ask, reveal and results screens with the emblem present.

Accessibility of the emblem itself: the digits are a `role="timer"` with an accessible name in words
("12 seconds left", "Out of time"), the digits themselves are `aria-hidden` so they are not read character by
character, and a polite live region announces ten seconds, five seconds and "Out of time. Your guess was
locked in." — those three only, never a tick.

---

## 8. Performance

Measured on the built site, desktop Chrome, 1280×800:

| | |
| --- | --- |
| Frame rate with the countdown running | **60 fps** over 5 s (301 frames) |
| Long tasks in that window | **none** |
| Art over the wire | **77.3 KB**, 4.9% of the page's 1.57 MB |
| DOM nodes added | **11** |
| Preact re-renders | **one a second** — the sand is written to a CSS custom property, not rendered |
| CSS added | 8.6 KB unminified |

The frame loop only reads a clock and writes one custom property. There is no layout work in it.

---

## 9. Screenshots

In `docs/bullzeye_laurel_timer/implemented/`, all taken from the real game on the pinned clock
(`scripts/art/capture-timer.ts`), not from a mock-up:

- `desktop-30s/10s/05s/00s.png`, `desktop-results.png`
- `mobile-30s/10s/05s/00s.png`, `mobile-results.png` (360×740)
- `desktop-night-*`, `mobile-night-*` — the same five, dark theme
- `desktop-reduced-motion-05s.png`, `desktop-reduced-motion-00s.png`
- `desktop-qa-page.png`, `mobile-qa-page.png` — every state at once, including the no-artwork fallback
- `compare-desktop.png`, `compare-mobile.png` — before and after, the "before" built from the
  `pre-laurel-timer` tag

The before/after pair shows a different question on each side: the question bank changed under a separate
piece of work in this repository while this was being built. Nothing about the timer caused it.

---

## 10. Remaining artwork requirements

Nothing is blocking. If you want the emblem better than it is:

1. **A painted hourglass at a larger size.** The bell and the mound were lifted from a 354×232 plaque, so at
   the 176 px desktop size they are near their native resolution and slightly soft. A clean hourglass painted
   on its own — bell and sand on separate layers, 2× — would sharpen the one part of the emblem that moves.
2. **A painted falling stream.** The stream is currently two SVG strokes. They read well at speed, but a
   painted stream with the same brush as the mound would sit better against the glass.
3. **A fourth shell for expiry.** Expiry reuses the urgent shell with a one-shot reaction. A shell with the
   laurels slightly scorched would land the moment better.
4. **Night-theme laurels.** The signs are painted objects and do not change at night, which is consistent —
   but if you want the emblem cooler after dark, that is a fourth set of shells.

---

## 11. Decisions I made that you may want to reverse

1. **The sand fills rather than drains** (§4). One constant.
2. **The phone header gives the logo and the signs' lettering a little room to the emblem** (§3). The
   alternative is a smaller emblem on phones, or a second header row that costs about 60 px of height.
3. **`biome.json`** now ignores `docs/bullzeye_*` as one pattern instead of eleven named kits — two new kits
   had appeared and were failing `npm run lint`. **`.claude/launch.json`** was reformatted by Biome.
4. **Two colour tokens** (`--clock-ink-warning`, `--clock-ink-urgent`) were added to `tokens.css`, because the
   design-token test forbids raw hex outside it.

---

## 12. Not deployed

Nothing has been pushed or published. Say the word and I will.
