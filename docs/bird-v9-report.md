# Bird V9 — what was built, what was used, what was rejected

Branch `bird-v9`. **The V9 bird is the bird.** It is drawn with no flag, no switch and nothing
asked for, and its feet are on the top of the target's rim.

The old five-picture bird is still in the code and still works, behind `?bird=v7`. That is not a
feature switch — it is there so the two can be put next to each other in the same scene, which is
how the comparisons in `docs/bird-v9-compare/` were made, and so there is something to fall back
to if the new art ever has to be pulled.

Nothing has been deployed.

---

## 1. Asset audit

All 87 supplied files were checked against `manifest.json` before anything was built.

| Check                                             | Result        |
| ------------------------------------------------- | ------------- |
| Files present                                     | 87 / 87       |
| SHA-256 vs manifest                               | 87 / 87 match |
| Canvas sizes and alpha bounds vs manifest         | all match     |
| Frames touching a canvas edge (clipping)          | **0**         |
| V7 flight PNGs byte-identical to the approved set | **28 / 28**   |

The 28 retained V7 flight frames are genuinely untouched — byte-for-byte identical to
`docs/bullzeye_bird_v8/retained_v7/flight/`. No V9 sprite was redrawn, mirrored, cut out of a
reference sheet, or substituted.

### Accepted and shipping (68 frames)

| Set                      | Frames | Note                                         |
| ------------------------ | ------ | -------------------------------------------- |
| `perch/*`                | 8      | left and right, plus rear                    |
| `look/*`                 | 8      | head turns and blinks                        |
| `takeoff/{left,right}/*` | 10     | crouch, open, push, lift, climb              |
| `landing/{left,right}/*` | 10     | approach, brake, reach, contact, settle      |
| `flight/<yaw>/<phase>`   | 32     | the untouched V7 set, 8 yaws × 4 wing phases |

### Rejected for runtime use

**`candidates/parts/right/` (19 files) — the modular rig.** Not used, and the complete frames are
used instead, which is what both the V9 prompt and `QA.md` recommend. Specific reasons:

- `body` reads left-facing, so it cannot serve as a right-side torso.
- `eye_open` is at a very different scale from the eye already inside `head_complete`.
- `feet_grip` / `feet_reach` are at a different scale from `foot_near_*` / `foot_far_*`.
- `tail` has no feather detail at render size.
- `wing_down` / `wing_folded` carry tail-like trailing spikes; the `_clean` variants are better.
- There are **no left-side parts at all**, so a rig built from these could only ever do one side.

No part was mirrored and presented as a registered opposite-side part.

### Accepted after a closer look

- **`perch/left`** was initially suspected of an identity mismatch. Compared against a mirrored
  `perch/right` at render scale it is the same head, crest, eye, beak and body mass; only the tail
  is longer and lower. Accepted. No mirroring is used anywhere in the shipped code.

### Artwork gaps and blemishes to be aware of

1. **Crest inconsistency.** `perch/*`, `look/*` and `landing/*_settle` do not agree on the crest:
   some are smooth, some have a tall spiky tuft. Visible if you step through the contact sheet in
   the lab; easy to miss at render size.
2. **`flight/180/level_up`** has a different crest and tail fan from the other three `180` frames,
   as `QA.md` warns. The four `180` frames also vary considerably in box size.
3. **Violet/magenta outline fringe**, about 1 px and about 1.6% of opaque pixels, exists in **the 28
   approved V7 flight PNGs and in none of the new V9 sprites**. Worth a look in night mode — it is
   pre-existing approved art, not something introduced here.
4. **`takeoff/*/02_open` already has tucked feet**, so it cannot be used as a planted frame. Handled
   by holding the foot grip through it and starting the handover at `03_push`.
5. **Left-facing perched frames disagreed on standing height by up to ~37%** (the right-facing set
   agreed to 2.3%). This is the single most consequential registration finding; it is corrected in
   calibration rather than in the artwork. `look/left_body_front_head` needed a 0.73 correction,
   `look/left_blink` 0.83, `look/left_body_right_head` 0.85.

Nothing was invented to fill a gap, and no frame was substituted for a missing one.

---

## 2. Registration and calibration

`scripts/art/build-bird-v9.py` measures every master, writes the runtime WebPs and seeds
`src/client/shot/bird9.calibration.json`. Re-runnable; a frame marked `"locked": true` is preserved
across rebuilds, so hand corrections are never lost.

Scale is normalised on **body landmarks, not silhouette span** — a frame with spread wings must not
ask to be drawn larger:

- **pupil height in master pixels** for frames where an eye is visible (38 frames);
- **toe-to-crown standing height** for upright wings-folded poses (18 frames);
- the two systems reconciled by a measured **bridge factor of 1.0311** (from the 13 frames that
  show both landmarks), with a family median for the remaining 12.

| Measure                                              | Value   |
| ---------------------------------------------------- | ------- |
| Frames calibrated                                    | 68      |
| `bodyScale` straying more than 2% from the reference | **0**   |
| Frames with a measured foot anchor                   | 66      |
| Frames with a measured torso anchor                  | 68      |
| Registered on the toes / on the body                 | 22 / 46 |

Airborne frames are registered on the **head** (eye centroid) where an eye is visible rather than on
the body centroid, because the centroid wanders as the wings open and close — that alone was causing
an 11-unit pop between two beats of the same yaw.

The bird is drawn at `WORLD_PER_UNIT = 741 / 40`, which holds `perch/right` at exactly the 40 stage
units the current bird occupies. One number to turn if it should be bigger or smaller.

---

## 3. Motion

`src/client/shot/bird9/motion.ts` is a pure, DOM-free state machine at **12 fps** (84 ms a beat):
perched, looking, perch turn, anticipation, takeoff, flight, air turn, approach, landing, settle.

- **Yaw and flap phase are separate tracks**, so the wingbeat keeps its cadence through a reversal.
- **Feet stay planted** through `01_crouch` and `02_open`; the handover begins at `03_push`. Grip is a
  continuous 0–1 blend between foot-pinned and head-pinned placement, so there is no jump at the
  handover — it moves by less than 0.25 per sample.
- **One airborne reference track per launch and landing**, rather than recomputing from each pose's
  own head-over-perch position — that was causing a 6–8 unit jump between lift and climb.
- **Reversals** are eased and curved: right→left via the front is `[90, 45, 0, 315, 270]`, via the rear
  `[90, 135, 180, 225, 270]`, and reversed the other way. The rear route genuinely shows the bird's
  back at its midpoint and the front route genuinely shows its face; both are asserted in tests.
- **Deterministic**: every path is a pure function of elapsed time, so tests can state what happens.

The departure climbs 52 stage units and travels 280 sideways, fading from 62% through. The stage is
only about 300 units tall and the rim sits near the top, so a bird that climbed as far as it
travelled left through the ceiling a third of the way into its own departure; it now goes mostly
sideways and stays readable. It is clear of the target well before the arrow arrives.

---

## 4. The motion lab

`#bird-lab` — a standalone page, loaded only when that hash is typed.

Sequence picker (perch, takeoff, landing, reversals, flight), transport (play, pause, frame-step,
replay, 0.1–1.5× speed, scrub), and toggles for anchors, target art, day/night, desktop/mobile 360
and 1–8× zoom. Per frame it reads out the key, the **master PNG filename**, the sprite file and
pixels, the drawn size in units, how the scale was derived, the anchor kind, the grip, and **the
toes-versus-perch delta**. A nudge editor adjusts toes, chest and size, marks the frame `locked`, and
**exports corrections to a versioned patch file** rather than leaving them in localStorage. A "show
every frame" contact sheet renders all 68 at production and enlarged scale.

Day/night in the lab drives the game's real theme, so artwork is judged against the actual backdrop.

---

## 5. How it is wired into the game

Entirely inside `src/client/shot/birdRig.ts`. **`rig.ts`, `rig.json` and `scene.ts` are untouched** —
deliberately, to stay clear of the concurrent work on Bully.

- The bird is drawn on every page load. No query, no setting, no condition.
- The module is behind a **dynamic import**, so the target and Bully paint first and the bird
  arrives a tick later. That is lazy loading, not a switch: there is no state in which the bird is
  not coming.
- Sprites arrive in waves — perch first, then the idles, then the departure — and nothing blocks. A
  wave that has not landed means the bird is simply absent; **scoring and navigation never wait on a
  bird**.
- A failed sprite is remembered, not retried every repaint.
- `prefers-reduced-motion` holds a single frame.

### Where the feet are

On the top of the rim: the topmost point of the board's outer circle, computed from the rig's own
board geometry and the bird's own anchor, which has already been through whatever horizontal shift
the layout applied to the target. Measured in the built game, the perched sprite's bottom edge
lands at stage y 52.86 against a rim top of 52 — under a unit, which is the sprite's own toe
registration, not a gap.

The old bird stood at stage y 71, nineteen units lower, with its toes inside the painted face. The
difference is plain in `docs/bird-v9-compare/desktop-perched.png`.

### The HUD was standing on the bird, and now is not

At the narrow end of the immersive layout the floating header ran in one row — score, emblem,
streak — about 530 px across, which is wider than the gap between the logo and the target. The
streak sign ended up over the top of the board and covered whatever stood there. This was not the
bird's doing: the old bird was hidden in the same place, only slightly less, because it stands
lower.

Below 1280 px the score and the streak now stack into a column, exactly as the phone header already
does, and the group sits against the left of its row rather than the middle. That takes the header
from about 530 px to about 330 and leaves the top of the target clear. From 1280 px up, the target
has shifted far enough right that a row of three clears the bird on its own, and the row is the
better-looking header, so nothing changes there. Below 900 px the layout is not immersive and the
header is above the scene anyway.

One rule in `src/styles/layout.css`, plus `flex: none` on the two signs — in a row their
`flex: 0 1 172px` is a width, and in a column it would be a height, which stretches the painted
wood into a plank.

Measured after the change, with the bird's box against every HUD element's box: clear at 900 × 560,
1024 × 700 and 1279 × 820, and clear at 1280 and above where the row returns.
`docs/bird-v9-compare/narrow-perched.png` is the 1024 × 700 picture; both birds are visible in it,
because the fix is to the HUD.

---

## 6. Measurements

All measured on this machine, from the production build. No real-device or network figures are
claimed, because none were measured.

|                          |                                            |
| ------------------------ | ------------------------------------------ |
| Masters supplied         | 34.2 MB (sprites alone 25 MB)              |
| Shipped sprites          | **1.1 MB**, 68 WebP files                  |
| Sprite metadata chunk    | 37.99 kB raw / **8.28 kB gzip**, lazy      |
| Bird code chunk          | 3.09 kB raw / **1.33 kB gzip**, lazy       |
| Main bundle              | 176.82 kB raw / **54.46 kB gzip**          |
| Lab chunk                | 11.11 kB raw / 4.02 kB gzip, lazy          |
| Lab stylesheet           | 3.04 kB raw / 1.00 kB gzip, lazy           |
| Added to the first paint | **nothing** — the bird is fetched after it |

A bundling problem was found and fixed along the way: the sprites were small enough that Vite was
inlining them as base64 into a chunk, 97 kB gzip on the critical path. They are files again.

---

## 7. What was run

|                              |                                                            |
| ---------------------------- | ---------------------------------------------------------- |
| Biome lint                   | clean on every file touched                                |
| `tsc --noEmit`               | 0 errors                                                   |
| New unit tests               | **61 passing** (43 motion and registration, 18 edge cases) |
| Whole unit suite             | **334 passing**, 24 files, nothing failing                 |
| Playwright, whole suite      | **194 passing**                                            |
| Playwright, bird integration | **10 passing** in the desktop project                      |
| Production build             | succeeds                                                   |

The new tests cover: frame coverage for every sequence and all 8 yaws × 4 phases; planted poses
having real foot anchors; every frame drawing within 18–80 units; wingbeat independence and cadence
across reversals; the perched bird never moving a toe; feet planted through `02_open`; grip running
1→0 without a jump; the departure leaving the target area and fading; landing order and toes pinned
from contact onward; all four reversal routes with the right endpoints and midpoints; determinism;
**interruption** (an idle abandoned mid-blink, the departure always starting at its beginning, never
reading past its end); **resize** (toes track the perch, the bird never rescales, a whole sequence
shifts rigidly); **image failure** (nothing drawn rather than a wrong pose, the game still playable,
recovery when a later wave lands); **reduced motion**; and **no interference** — including a static
check that nothing under `bird9/` imports game state, scoring, or the question bank, and an e2e that
plays a full round with and without the bird and asserts **the same score**.

Two of the e2e tests are about the switch itself: one asserts the bird is drawn with nothing asked
for, the other that `?bird=v7` brings back the old one and that a full round scores identically
either way. A third opens a 1024 × 700 window and asserts the bird's box does not touch any HUD
element's box — it fails on the old one-row header, which is how I know it is testing the thing it
claims to.

Two runs of the whole suite each threw one timer failure, a different one each time, and neither
reproduced: `timer.spec.ts` asserts on a mocked clock and goes flaky under five parallel workers.
The rule I added does not apply at the desktop project's 1280 x 720 — I checked the media query in
the browser — nor at the 360 px project, so neither failure can be this change. Three runs of
`timer.spec.ts` alone and two more of the whole suite were clean.

A note from verifying alongside the work on Bully: `rig.ts` was being edited while I was testing,
and a build taken mid-save produced a scene that threw in `rig.apply`. Re-running after the save
settled was green. If the archery scene ever renders empty, rebuild before concluding anything.
Playwright runs against `dist` on port 4173, not a dev server, so source edits are invisible to it
until `npx vite build` has been run again.

---

## 8. Side by side

In `docs/bird-v9-compare/`, with its own README: both birds, in the real game, on the same question,
at the same instant, at 1440 × 900, 1024 × 700 and 375 × 812. Perched stills, the idle loop and the
departure as animations, and a four-moment strip of the takeoff.

The capture freezes the page's clock and steps it one 84 ms beat at a time, so frame _n_ on the left
and frame _n_ on the right are genuinely the same moment, and the animations play back at the rate
they were shot at. `scripts/art/compare-birds.mjs` takes the frames, `scripts/art/compose-birds.py`
lays them out; the raw bursts are about 100 MB and are not kept.

---

## 9. Still open

- **Real-device and real-network measurements** have not been taken, so none are claimed.
- The crest inconsistency, the `flight/180/level_up` outlier and the V7 violet fringe are artwork
  questions, listed above, for you to call.
- The stacked header below 1280 px is a visible change to the game's chrome, in section 5. It is
  the mobile header's own arrangement and it clears the target, but it is your design, so look at
  `docs/bird-v9-compare/narrow-perched.png` and say if you want it shaped differently.

No deployment.
