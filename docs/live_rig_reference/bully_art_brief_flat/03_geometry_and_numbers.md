# Bully's live rig — geometry for an artist

Everything here was measured from the production files at the commit named in `05_file_manifest.md`.
No value is a guess unless it says so.

## Coordinate system

The rig is drawn in **stage units**, an abstract SVG space. The visible stage is 302 units tall; its
width varies from 400 to 960 with the window. The character does not change size with the window.

A part is placed like this (`src/client/shot/rig.ts`):

```
<g transform="translate(origin + pos) rotate(rot) scale(scale)">
  <image x="-pivot.x / unit" y="-pivot.y / unit"
         width="size.x / unit" height="size.y / unit" />
</g>
```

- `unit` = **1.75** for the whole rig.
- `origin` = **(30, 50)**; every `pos` in `rig.json` is relative to it.
- So a part's on-stage size is `native_px / 1.75 * scale`, and its `pivot` (in native pixels) is the
  point that lands on `pos`.
- **Pixels per stage unit for a part = `1 / (scale / 1.75)`.** This differs per part; see the table.

Useful landmarks, in `rig.json`'s `pos` space (add `origin` for stage coordinates):

| Landmark              | Position                       | Notes                                                                                  |
| --------------------- | ------------------------------ | -------------------------------------------------------------------------------------- |
| Ground / hoof contact | y = **248**                    | `FEET` in `rigData.ts` is `[70, 248]`; the character scales about this point on phones |
| Hip (near leg)        | (52, 169)                      | top-centre of the front leg master                                                     |
| Hip (far leg)         | (88, 169)                      | top-centre of the far leg master                                                       |
| Hem bottom edge       | y = **197.8**                  | everything above this on the legs is covered                                           |
| Fur/hoof boundary     | y ≈ **228.4**                  | measured from pixel luminance, not from a stored value                                 |
| Neck pivot            | (70, 122)                      | the whole head group rotates about this                                                |
| Shoulders             | draw (42, 135) · bow (98, 134) | arms are solved by two-bone IK from here                                               |

On a screen narrower than 560 px the character — and only the character — is scaled by **1.15**
about `FEET`. The ground line therefore does not move.

## Layer order

Back to front: `env, stand, board, bird, armFar, bowBack, body, armNear, head, armNearFront,
bowFront, arrow, handNear`, then a night colour wash, then an effects group.

Within the `body` layer, by `z`: tail 1 · leg_back 2 · leg_front 3 · quiver 3 · hem 4 · torso 5.
**The hem is drawn over both legs**, which is why the top third of each leg is never seen.

Within the `head` layer, by `z`: horn_far 3 · head 4 · mouth 5 · eye 6 · brow 7 · feather 7.5 ·
hat 8 · horn_near 8.5.

## Groups and what rotates

Only three groups exist: `head`, `head/feather` and `tail`.

| Group          | Rotates about                   | Driven by          |
| -------------- | ------------------------------- | ------------------ |
| `head`         | `neck` marker (70, 122)         | `pose.rot.head`    |
| `head/feather` | `feather` marker (54.77, 48.14) | `pose.rot.feather` |
| `tail`         | `tail` marker (42, 186)         | `pose.rot.tail`    |

**There is no ear group.** `rig.ts` maps a group path `head/ear` to the `ear` marker and
`poses.ts` animates `pose.rot.ear`, but no part in `rig.json` belongs to that group, so the channel
moves nothing today. The ear is painted into `20_master_head.png`. This is a real gap, not an oversight in
this document — see the gap list.

## Masks and clipping

The rig contains exactly **one** mask, `shotDistal*`: a horizontal alpha ramp (transparent to 0.33
of the forearm's width, opaque from 0.45) applied to a second copy of the drawing forearm, so the
far end of that arm may cross the face while the near end does not. It has nothing to do with the
head. **No head, face or leg part is masked or clipped.** Overlap is handled purely by draw order.

## Anchored overlays

Eyes, brow, mouth and the reaction extras are not placed by `pos`; they are placed at a named
**marker**, which is why one sprite serves every expression.

| Overlay                       | Marker                 | Native canvas | Scale  | px/unit | On-stage size |
| ----------------------------- | ---------------------- | ------------- | ------ | ------- | ------------- |
| every `face_eye_*`            | `eye` (91.93, 79.61)   | 130 × 92      | 0.5210 | 3.36    | 38.7 × 27.4   |
| `face_brow_sad`               | `brow` (91.93, 79.61)  | 130 × 92      | 0.5210 | 3.36    | 38.7 × 27.4   |
| `face_mouth_flat/smirk/press` | `mouth` (102.5, 114.5) | 115 × 40      | 0.3500 | 5.00    | 23.0 × 8.0    |
| `face_mouth_smile`            | `mouth`                | 61 × 17       | 0.5767 | 3.04    | 20.1 × 5.6    |

Every eye and brow sprite shares one canvas (130 × 92) and one pivot (65, 56), so they are
interchangeable. **A new eye state must use that canvas and that pivot.** The mouths do not share a
canvas, which is why `face_mouth_smile` has its own scale and pivot; a new mouth is easiest if it
reuses the 115 × 40 / pivot (60.2, 22.7) / scale 0.35 form.

The eye group is additionally offset by the look direction: `translate(eye + look * 0.5)`, where
`look` runs roughly −1.8 to +1.8. That is the whole of the rig's "where is he looking" machinery —
the pupils do not move inside the sprite, the sprite moves.

## Structural parts

| Part      | Native    | Scale  | px/unit | On-stage     | Pivot (native) | Placed at              |
| --------- | --------- | ------ | ------- | ------------ | -------------- | ---------------------- |
| head      | 511 × 483 | 0.3500 | 5.00    | 102.2 × 96.6 | (256.8, 410.2) | (70, 122)              |
| hat       | 398 × 205 | 0.3500 | 5.00    | 79.6 × 41.0  | (198.8, 102.5) | (72.05, 52.23) rot −3° |
| feather   | 257 × 230 | 0.3500 | 5.00    | 51.4 × 46.0  | (245.9, 226.4) | (54.77, 48.14)         |
| horn_near | 117 × 133 | 0.3500 | 5.00    | 23.4 × 26.6  | (96.8, 105.6)  | (48.41, 74.27)         |
| horn_far  | 91 × 103  | 0.3500 | 5.00    | 18.2 × 20.6  | (15.6, 81.9)   | (103.64, 67.45)        |
| torso     | 453 × 422 | 0.3081 | 5.68    | 79.8 × 74.3  | (235, 0)       | (70, 112)              |
| hem       | 311 × 144 | 0.3376 | 5.18    | 60.0 × 27.8  | (155.5, 0)     | (70, 170)              |
| leg_front | 215 × 395 | 0.3500 | 5.00    | 43.0 × 79.0  | (107.5, 0)     | (52, 169)              |
| leg_back  | 215 × 395 | 0.3500 | 5.00    | 43.0 × 79.0  | (107.5, 0)     | (88, 169)              |
| tail      | 290 × 313 | 0.3500 | 5.00    | 58.0 × 62.6  | (269.7, 12.5)  | (42, 186)              |
| quiver    | 229 × 452 | 0.2942 | 5.95    | 38.5 × 76.0  | (114.5, 226.0) | (30, 130) rot −28°     |

## The head as it actually is

These are measurements, not a style judgement.

- **Head-to-hat width ratio = 1.237** using alpha bounding boxes (fur head 98.2 u, hat 79.4 u), or
  **1.284** using full sprite boxes (102.2 u / 79.6 u). _This is the single most important number to
  match._ A replacement head that is wider than about 1.3 hat-widths will not read as Bully.
- The whole head assembly — fur head, hat, feather, both horns — is **115.25 × 133.70 stage units**.
- `horn_near` is 23.4 u wide and `horn_far` 18.2 u: the horns are **small**, a little under a
  quarter of the head's width each, and they sit low, tucked against the hat's brim.

### Observed yaw of the baseline head

The rig stores no yaw, so this is read off the art:

- Both eyes are drawn, in one sprite, with the far one foreshortened: near eye **52 px** wide, far
  eye **31 px** wide, **ratio 0.596**, at equal heights (57 and 56 px).
- The eye pair's centre sits **22.2 u right of the head's centre, which is 43.4% of the head's
  half-width**.
- One ear only, on the screen-left side, painted into `20_master_head.png`. The far ear is not drawn at all.
- The muzzle's long axis points screen-right and slightly down.

Taken together that is a **three-quarter head turned roughly 45–55° to screen right** — a cartoon
three-quarter, with the far eye cheated into view rather than a geometrically correct projection.
**The 45–55° figure is an estimate derived from the two measurements above; it is not a stored
value.** Match the measurements, not the estimate.

### The turn that is wanted

Baseline (≈45–55° right) → one intermediate (≈25°) → straight-on (0°) → hold → back out through the
same intermediate → baseline. Turn direction is **toward the viewer**, i.e. the muzzle swings from
screen-right toward the camera. The body does not turn at any point and the hat must stay on.

**Deliver both forms.** A whole-head assembly is needed for the straight-on and intermediate views,
because the fur, horn and hat silhouettes all change together. Modular overlays are needed on top of
it for the eyes, brow and mouth, because the game drives blink and look independently of head angle
and must keep doing so.

Registration tolerance: the neck pivot must land within **±1 stage unit (±5 px at native density)**
of the baseline's, and the hat brim's width must be within **±2%** of the baseline's, or the swap
pops. `06_marker_positions_in_renders.json` gives every marker's exact pixel position inside each assembled
render, so a new head can be lined up against `10_MATCH_THIS_head_open.png` directly.

## Legs, if new hoof art is ever needed

the front leg master and the far leg master are the same 215 × 395 canvas, pivot (107.5, 0) at the top
centre of the hip, hanging straight down with no rotation. Measured from the pixels:

- **Ankle seam** — where fur gives way to horn — is at **native y ≈ 297** (stage y 228.4). Mean
  luminance drops from 144 to 74 across native rows 288–300, and saturation from 0.70 to 0.59.
- **Toe / ground contact** is the bottom edge, native y = 393–395 (stage y 248), spanning native
  x 16–199, i.e. stage x 33.7–70.3 for the near leg — a contact patch **36.6 u wide**.
- Limb length hip to ground: **79.0 u**. Shank width at 70% of that length: **34.6 u**
  (width ÷ length = **0.440** — he is a stubby, heavy-legged cartoon bull).

The branch now cuts these two sprites into shank and hoof pieces at the seam above and bends them
with IK. Those derivatives are prototypes built from the masters; they are labelled as such in the
manifest and are **not** baseline art.
