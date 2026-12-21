# Additional art needed, in batches

> **Superseded.** The remaining work is specified in [art-requests-v3.md](art-requests-v3.md). This file is kept as the record of the V1/V2 requests.

Written after running the approved kit (`docs/bullzeye_art_kit/`) through the rig. What the kit already covers is in `concepts/rig/art/bully/`. This file lists only what is missing or too small, in the order to generate it.

## Why the kit alone is not enough

- **Resolution.** The kit parts are about 1.75 px per rig unit. The spec asks for 3. On a retina card the art is drawn about 2x enlarged. Environments are worse (about 3.3x). The look holds in motion but is soft when still. Every new request below is at **3 px per unit** and the existing body parts should be regenerated at that size at the end (Batch 3).
- **Arms.** The kit has one bent arm with the sleeve cuff and glove baked in. The rig needs straight segments.
- **Hands.** All six kit paws are closed fists. There is no open hand or flat hand.
- **Baked-in text.** Both environment crops have a caption pill ("Day (400 × 330)") painted into the bottom. I cropped it off, which costs the lowest 17% of the picture.

## Delivery rules for every request

- One part per image, **no other parts or captions in the frame**. Do not lay several parts on one sheet unless noted.
- **Transparent PNG** if the tool can do it. Otherwise a flat background of exactly `#FEF8F0` (the kit's paper colour), no gradient, no vignette, no ground shadow. My cutter handles that colour cleanly. Do not use green.
- Same style as `reference/hero.png`: same line weight, fur texture, three-tone shading, top-left key light, warm dark-brown contour.
- Character faces **right**. Straight-on side/three-quarter views exactly as stated. No perspective tilt.
- Keep each part's edge fully opaque and clean. Do not fade or blur the ends of limbs.
- Sizes below are canvas sizes in pixels at 3 px per unit, with a 6 px margin. Keep proportions if the generator cannot hit the exact size. I normalise scale in the pipeline.

---

## Batch 1: needed to validate the rig (generate first)

> **Status.** Most of Batch 1 arrived in kit V2 and is integrated as the `bully2` set: arms, paws, arrow and closed eyes. Still open from this batch: separate bow limbs and riser, a hook paw with a string gap, far-side arms. See [art-v2-integration.md](art-v2-integration.md).

These replace the parts I had to improvise. When they arrive the arm and hand animation can be judged properly.

### 1.1 Straight arm segments (2 images, plus 2 optional far-side variants)

The kit's bent arm is cut in two in the prototype. It works at rest and in most poses, but the elbow has no real shape and only one bend direction looks right.

| Image       | Content                                                                                    | Canvas   | Orientation                                                                                                  | Connection points                                                                                                                                        |
| ----------- | ------------------------------------------------------------------------------------------ | -------- | ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `arm_upper` | Upper arm: puffy cream sleeve cuff at the shoulder end, then fur arm, same shading as hero | 150 × 78 | **Perfectly horizontal, shoulder on the left, pointing right.** Straight, no bend, no taper beyond about 10% | Shoulder joint: centre of the cuff end. Elbow joint: centre of the right end. Both ends **fully rounded and opaque** so a rotated copy overlaps cleanly. |
| `arm_fore`  | Forearm: fur arm ending in the brown leather wristband. **No glove, no hand.**             | 150 × 72 | Same: horizontal, elbow on the left, wrist on the right                                                      | Elbow joint: centre of the left end, rounded. Wrist: centre of the band's right edge, flat cut straight across so a paw can overlay it                   |

Optional: `arm_upper_far`, `arm_fore_far`, the same two drawn about 12% darker and cooler, for the arm behind the body.

### 1.2 Paws: missing hand states (6 images)

Existing fists are kept. Needed, all on the same glove design as the kit paws, all facing right with the wrist on the left, canvas 130 × 120:

| Image       | Description                                                                                                                                                                                    |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `paw_open`  | Open hand, fingers spread, palm toward the viewer, as if waving or cheering                                                                                                                    |
| `paw_flat`  | Flat hand, fingers together, held against the face (facepalm), palm toward the viewer                                                                                                          |
| `paw_grip`  | Fist wrapped around a vertical bow grip, seen from the side, with a visible empty channel where the bow passes through the fist (the bow is drawn separately and passes behind the thumb side) |
| `paw_hook`  | Three fingers hooked, drawing a bowstring, seen from the side. A clear gap at the fingertips for a thin line                                                                                   |
| `paw_relax` | Relaxed half-open hand hanging                                                                                                                                                                 |
| `paw_point` | Index finger raised (optional)                                                                                                                                                                 |

Connection point for all: the wrist, centre of the left edge.

### 1.3 Bow (3 images) and arrow (2 images) at 3 px/u

The kit bow is only 221 px tall, enlarged 1.19x. Request, all at final size (the bow is about 150 u tall, so 450 px):

| Image            | Content                                                                                                           | Canvas   | Notes                                                                                        |
| ---------------- | ----------------------------------------------------------------------------------------------------------------- | -------- | -------------------------------------------------------------------------------------------- |
| `bow_limb_upper` | Upper half of the bow, vertical, curving to the right (belly toward the target), tip hook curling left at the top | 90 × 240 | Lower end is a **square cut at exactly the grip centre**, hidden under the riser. No string. |
| `bow_limb_lower` | Lower half, mirror image of the above                                                                             | 90 × 240 | Same square cut at the top                                                                   |
| `bow_riser`      | The wrapped grip as a separate short cylinder, vertical                                                           | 40 × 100 | Wider than the limb ends so it covers the cuts                                               |
| `arrow_flight`   | Whole arrow, horizontal, tip on the right: red fletching, wooden shaft, steel head. No motion blur                | 280 × 60 | Tip at the right edge. Total length tip to tail about 70 u                                   |
| `arrow_stuck`    | The rear third of that arrow only (fletching + 25% of shaft), horizontal, **end of the shaft cut square**         | 100 × 60 | Used when the arrow is embedded in the board                                                 |

### 1.4 Eyes: closed variants (2 images, each a pair like the kit eyes)

The kit eyes are three-quarter pairs. Add, same pair layout and scale as `eyes_r0c0`:

- `eyes_closed_sad`: both eyes shut, curving downward (∪ lids with lashes), for the miss reaction.
- `eyes_blink`: both eyes shut, flat line with lashes, for blinking.

---

## Batch 2: needed soon, not blocking

### 2.1 Target and stand (2 images)

The kit target is good, but it has a second loose A-frame fused to its right foot and a painted ground shadow. I cut both off. Its painted rings fall at 22 / 40 / 58 / 79 / 100% of the face radius, close to the proposed accuracy bands (see art-spec section 13). Request:

- `board_front`: the round board seen **straight on** (perfect circle), wood rim, painted rings exactly as in the kit, centre cross. 520 × 520, transparent corners.
- `stand`: a three-legged easel stand, front view, symmetric, legs splayed, **no ground shadow**. 520 × 380. Top of the stand meets the board's lower rim.

### 2.2 Environment layers (day and night, 8 images)

The kit crops are 400 px wide and have a caption painted in. Request each at 1200 × 990 (3 px/u), **no text, no pills, no frames**:

- `env_sky_day`, `env_sky_night` (sky with soft clouds, moon and stars for night; fills the whole frame)
- `env_far_day`, `env_far_night` (distant hills and castle, transparent above the skyline)
- `env_mid_day`, `env_mid_night` (tree on the left, fence, rocks; transparent elsewhere; keep the area behind the archer (left third, lower half) calm, low contrast)
- `env_ground_day`, `env_ground_night` (grass strip with flowers, bottom 30% of the frame, transparent above)

### 2.3 Face extras (6 images, transparent, about 90 × 90 each)

`sweat_drop` (blue, one drop), `tear` (blue, one), `anger_mark` (red cross-pulse), `blush` (soft pink cheek patch, 120 × 70), `dizzy_stars` (three small yellow stars in a ring), `sparkle` (gold four-point star; the kit one can be used, this is a higher resolution copy).

### 2.4 Bird flap frames (4 images, 120 × 120 each)

Same blue bird as the kit, wings at four stages of a flap (up, mid-up, mid-down, down), facing right. The kit has two poses only.

### 2.5 Arrow hole (1 image, 72 × 72)

A dark splintered hole in painted wood, seen straight on, centred, for under the stuck arrow.

---

## Batch 3: polish (after the rig is validated)

- **Regenerate the body at 3 px/u**: `head`, `torso`, `hem`, `leg` x2, `tail`, `quiver`, `hat`, `feather`. Same drawings as now, larger. Request the head **without ears and horns** as well (skull, muzzle and tuft only) so the ears and horns the kit already supplies as separate parts can flick and tilt independently.
- **Hat variants**: the hat slightly tilted back (celebration) and pushed forward (disappointment).
- **Far-side hand set**: the paws above in the darker far-side tone.
- **Torso variants** (optional): the kit also shows a torso without the strap (`torso_vest`) and from behind (`torso_back`). Not needed unless a pose needs them.

## Example prompt (Batch 1.1, upper arm)

> Game art sprite, single part on a flat #FEF8F0 background with no shadow: the upper arm of a stocky cartoon bull archer wearing a green tunic with a puffy cream rolled sleeve cuff. The arm is perfectly straight and horizontal, shoulder (the cuff) at the left, elbow at the right, both ends fully rounded. Short golden-brown fur with soft painterly shading in three tones, a thin warm dark-brown outline, key light from the top left. Match the attached hero image exactly in colour, line weight and fur. Canvas 150 × 78 px. No hand, no other body parts, no text.
