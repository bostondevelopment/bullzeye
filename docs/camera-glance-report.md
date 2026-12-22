# Camera glance — art audit and registration report

Branch `bird-v9`. Sources: `docs/BullzEye_Camera_Glance_Live_Rig_Kit (1)/` and
`docs/BullzEye_Camera_Glance_Feather_Supplement/`, both read-only.

**Enabled on the user's approval, 22 Dec 2026.** The head turn is the glance the game plays, and
the near ear is its own piece. `?glance=pupil` goes back to the pupil slide, which is also the
automatic fallback if the head art fails to load. `?impatience=0` silences the lot.

Measured in the running game with everything on, one question, hands off the ruler:

| gesture         | fires at                   | evidence                                             |
| --------------- | -------------------------- | ---------------------------------------------------- |
| shoulder loosen | 5311 ms                    | shoulder leaves its marker (98, 134), travels 1.12 u |
| hoof scrape     | 10161 ms                   | 6 split pieces, painted legs hidden, dust peaks at 3 |
| camera glance   | 15441 ms                   | base → 25° → front (1080 ms) → 25° → base            |
| bullseye stomp  | on a perfect shot          | legs split, `dust_stomp` on, 4 puffs, restored clean |
| ear flick       | idle, ~6.5 s into the loop | ear rotates −5.49° to +7.83°                         |

The ear flick is not new code. The idle has always written `rot.ear = 8 * flick` and the
expressions have always turned the ear; none of it could be seen, because the ear was painted into
the head. Splitting it is what made an animation that was already there visible for the first time.

Reduced motion still holds: full escalation forced, nothing moved, ear pinned at 0°.

## Accepted

| Asset                                  | Shipped as                                                | Weight              |
| -------------------------------------- | --------------------------------------------------------- | ------------------- |
| `head_front.png` (supplement)          | `head_front.webp`                                         | 53.2 KiB, 0.996 bpp |
| `head_turn25.png` (supplement)         | `head_turn25.webp`                                        | 49.8 KiB, 0.932 bpp |
| `feather_front.png`                    | `feather_front.webp`                                      | 10.2 KiB            |
| 6 eye states, front and 25°            | `face_eye_{front,turn25}_{open,half,closed}.webp`         | 1.5–4.9 KiB each    |
| 4 brows                                | `face_brow_{front,turn25}_{neutral,raised}.webp`          | 1.3–1.5 KiB each    |
| `face_mouth_front_flat.png`            | `face_mouth_front_flat.webp`, hung at both views' markers | 1.3 KiB             |
| `ear_near.png`, `head_no_near_ear.png` | `ear_near.webp`, `head_no_ear.webp`                       | 38.4 KiB            |

Glance total **180 KiB**; ear split a further **44 KiB**. Both load deferred and non-fatally
alongside the character, exactly like the fidget art: if they never arrive, the pupil slide and the
whole painted head carry on and nothing fails.

## Rejected / not used

- **The kit's own `head_front.png` and `head_turn25.png`** — superseded by the supplement pair with
  the feather unbaked. The baked ones would freeze the plume for 1.5 s.
- **`ear_far.png`** — both assemblies already carry two ears, and the brief says not to place it on
  them. Nothing in the 50° baseline needs it.
- **25° eye/brow variants were accepted but are barely exercised**: both blinks fall inside the
  front hold, so no turned blink art is needed, as the amendment says. They are wired and tested so
  a blink crossing the transition degrades correctly rather than popping to a front eye.
- All `*_guides.png`, `qa/`, `reference/`, `preview.html` — calibration material, not runtime art.

## Claims checked rather than trusted

`scripts/art/build-bully-glance.py` refuses to convert anything that fails these.

- **All 6 declared stage markers derive exactly** from their native pixels and the stated assembly
  pivot. No typo in either registration file.
- **The supplement heads differ from the kit pair only above row 235** — 0 visible pixels changed
  below it. (My first pass flagged ~1 400; every one had alpha 0 in both images, i.e. invisible RGB
  under full transparency. The artist's claim is exactly true.)
- **The healed base matches the live head at x ≥ 220**: mean difference 3.25, p99 13, nothing above
  64 — a smooth codec noise floor, not repainting. The reference master in the kit differs from the
  shipped `head.webp` by up to 122, which is where that noise comes from.
- **The cut ear composites back to the live head**: 47 px live-only, 14 px reconstruction-only.

## Measured geometry

Head mass, opaque alpha > 128, rasterised at 0.25 stage units:

|                       | width    | centroid x | crown y | area    |
| --------------------- | -------- | ---------- | ------- | ------- |
| live `head+hat+horns` | 98.00 u  | 71.78      | 31.75   | 6868 u² |
| 25° assembly          | 97.25 u  | 71.63      | 29.75   | 6885 u² |
| front assembly        | 105.25 u | 69.52      | 28.75   | 7162 u² |

- **The 25° is within 0.8% of live on every axis** — width 0.75 u, centroid 0.15 u, area 0.3%.
- **The front is 7.4% wider**, which is the artist's disclosed 7%, and it is the second ear becoming
  visible. The hat is held to within 1 px across all three views (347/348/348 native), so the
  1.24 → 1.32 fur/hat ratio is entirely the ear, not a swollen hat. A head turning to face you
  genuinely does get wider; this is correct, not a defect.
- **The centroid moves only 2.26 u** (3.7 CSS px desktop, 2.2 phone) and the crown rises 3 u. The
  head rotates, it does not slide. What looks at first glance like a leftward shift is the muzzle
  swinging to centre, which is what a turn is.
- At production phone size (0.938 px/u) the head goes **91.9 px → 98.7 px** across the turn.

Calibrated markers added to `rig.json`, all derived and verified:

| marker                           | stage, relative to origin                               |
| -------------------------------- | ------------------------------------------------------- |
| `eyeFront` / `eyeTurn25`         | (69.946, 75.954) / (83.346, 76.354)                     |
| `mouthFront` / `mouthTurn25`     | (69.946, 113.554) / (89.946, 113.554)                   |
| `featherFront` / `featherTurn25` | (50.346, 48.354) / (52.346, 48.154)                     |
| `ear`                            | **(50.64, 80.36)**, replacing the placeholder (50, 100) |

The front eye and mouth anchors land at x ≈ 69.95, directly over the neck pivot at x = 70 — the
registration is internally consistent for a symmetric front view.

## The neck join

The brief's central worry. Offline, the front head's underside sits up to 9.7 u above the live
head's at stage x 95–103 (bow shoulder) and the 25° up to 3 u at x 40–44 (draw shoulder). But the
torso is opaque across that whole band and the arms draw between torso and head, so nothing can
open into background. Confirmed in the rig: see `camera-glance-qa/03-neck-join-front-hold.png` —
the fur meets the collar with no notch at either predicted band.

No gap. No localized fur correction is needed.

## The feather

The live plume keeps its own clock, angle and velocity throughout: `pose.rot.feather` is never
touched by the glance. Only the image, pivot and attachment marker swap, and only at the front
step; the 25° keeps the live feather, so there is one swap each way rather than two. The group
rotates about each view's own quill base, so the plume turns about its own stem and not the one it
had a frame ago. Verified: no frame ever shows both feathers.

## Cancellation

Every interrupt restores the painted head within one frame:

| interrupt    | turned head cleared after |
| ------------ | ------------------------- |
| Lock in      | 18 ms                     |
| Shot         | < 16 ms                   |
| New question | < 16 ms                   |

This found one real defect. `blend` took the head from whichever pose was nearer, so a shot fired
mid-turn kept the turned head through the first 35% of the transition — the stale frame the brief
forbids. The head now follows the pose being blended **to**; only the glance ever leaves `base`, so
nothing else is affected. Pinned by a test.

## The ear split (independent)

Switched on its own with `scene.setEarSplit()` and the lab's "Split near ear" — it can be accepted
or rejected without touching the glance. The ear draws **over** the healed base at z 4.1, which is
the order its cut was verified in; behind the head (my first attempt at z 3.5) it vanished entirely.

- **At rest it is invisible**: `06-ear-whole-head.png` and `07-ear-split-at-rest.png` are the same
  picture.
- **Through ±12° no tear opens.** Enclosed-transparency count is 95 px at rest and 93–112 px across
  the whole range, worst horizontal run 7 → 10 px; these are pre-existing antialiasing pinholes
  scattered over the entire head, present at rest, and they do not grow at the root.

Nothing drives a flick yet — no gesture asks for one. The rotation channel (`pose.rot.ear`) exists
and is already expression-driven.

## Timing, as measured in the rig

Design: base → 25° at 87 ms, front at 174, hold, 25° at 1287, base at 1393, done at 1500.
Measured at quarter speed: **85, 173, 1285, 1393** — every threshold within 2 ms. The intermediate
is held ~87 ms going out and ~106 ms coming back; long enough to be seen, short enough not to read
as a third pose. No frame ever showed two heads.

## Gates

tsc clean · biome clean (141 files) · **356 unit tests** · **194 Playwright** · production build
196 ms. Reduced motion still draws nothing.

## Not verified

- **No real device.** Everything here is desktop Chrome, including the "phone" captures, which are
  an emulated 375 px viewport at production scale — not a mid-range phone.
- No performance profiling beyond the build; the two assemblies are 103 KiB of the 180 and are
  decoded once, but frame cost on a real phone is unmeasured.
- The 1.24 fur/hat ratio remains a disclosed departure at the front view (1.32). I judge it correct
  — it is the second ear — but it is a judgement, not a measurement that can prove intent.
