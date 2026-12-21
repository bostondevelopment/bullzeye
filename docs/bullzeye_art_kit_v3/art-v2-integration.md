# Art kit V2: integration report

Source: `docs/bullzeye_art_kit_v2/` (supplement to V1, V1 untouched). Result: art set **`bully2`**, previewed at
`concepts/rig/rig-preview.html?set=bully2` and side by side with Concept A and V1 at `concepts/rig/compare.html`.
Production scoring, share thresholds and `src/` are unchanged. The ring mappings are still display-only options.

## What was extracted, and from where

The individual candidate PNGs in `batch1_candidates/` are small (arm 110 × 64, paw about 70 × 55, arrow 144 × 29). The
**spec sheet** (`reference/spec_sheet.png`) carries a clearer, larger render of every Batch 1 part, so those were cut
from it instead (`scripts/artkit/extract2.py`, same matting as V1, largest connected piece per box):

| Part             | Candidate PNG | Spec-sheet cut used                   | Gain |
| ---------------- | ------------- | ------------------------------------- | ---- |
| arm_upper        | 110 × 64      | 157 × 93                              | 1.4x |
| arm_fore         | 95 × 53       | 143 × 68                              | 1.4x |
| paws (6 + point) | about 70 × 55 | about 100 × 73                        | 1.4x |
| arrow_flight     | 144 × 29      | 233 × 37                              | 1.6x |
| closed eyes      | 62 × 23       | 58 × 25 (separate halves)             | same |
| bird flaps (4)   | 70 × 56       | same (spec sheet has no cleaner copy) | none |

These are native pixels, not upscaled. At the rig's scale the V2 arms, hands and arrow render at about 3.3 to 3.5 px
per unit (spec target: 3). V1 parts are about 1.75.

## Replaced (V2 is better)

| Asset                                                        | Why                                                                                                                                                                                         |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Arms (upper, forearm)                                        | Genuinely straight, fur plus cream rolled sleeve plus brown wrist band as in the hero. V1 was one bent arm cut in two at the elbow. No cut, no cross-fade, no seam.                         |
| Paws: grip, hook, relaxed, open, flat (+ new point)          | V1 had fists only. Real open and flat hands now read correctly in cheer and facepalm. Hand point is the glove centre, so a fist wraps the riser and the cuff trails back along the forearm. |
| Arrow (flight and stuck)                                     | 1.7x the detail, clean fletching and head. The stuck arrow is the rear of the flight arrow (the candidate stuck crop had torn paper debris on it).                                          |
| Closed eyes: `blink`, `squeeze`, new `closed`, `happyclosed` | V1 had no closed eyes. The two halves are composed into a pair to match the V1 eye spacing. `happyclosed` exists but the pose driver does not use it yet.                                   |
| Bird flap frames                                             | Four real flap frames instead of two poses alternated. The rest cell also uses a V2 frame so body size is consistent.                                                                       |

## Retained from V1 (and why)

| Asset                                                                                              | Why V1 stays                                                                                                                                                                                                                  |
| -------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bow limbs and riser                                                                                | V2 gives a whole bow with the grip wrap (81 × 192) and a plain unwrapped bow (65 × 183). Neither is split into limbs, and both are smaller than the V1 bow (68 × 221, already cut). Cutting V2 would lose detail for no gain. |
| Target and stand                                                                                   | V2's reference is 122 × 132 against about 160 px of face in V1. Batch 2 asks for the proper front-on version.                                                                                                                 |
| Body, head, hat, feather, ears, tail, quiver, face parts, mouths, brows, `sad`/`happy`/`wide` eyes | Not part of V2.                                                                                                                                                                                                               |
| Environments                                                                                       | V2 sheets contain scenery, but they are small, and the fixed painted tree and fence composition of V1 is the approved look.                                                                                                   |

## Visual quality: V1 against V2

- **Arms.** Clear improvement. V1's baked bend gave tube-like arms with a visible direction change at the cut. V2 arms bend only at the IK elbow, and the sleeve cuff survives every pose.
- **Hands.** Largest single improvement. Open palm and flat hand now exist. Hook at the string and fist on the riser are both legible at full draw.
- **Sharpness.** V2 arms, hands and arrow are visibly crisper than the body and head, which are still 1.75 px/u. This is the main remaining inconsistency (see Batch 3).
- **Shading.** Same top-left key, same warm outline. No clash with the head or torso was found in any tier.

## Tested

Preview with `?set=bully2`, desktop and 375 px, light and dark:

- Tiers bull, inner, strong, edge, miss, plus `dir=down` ground stick.
- Pivot-tool sweep at phases 0, 0.25, 0.5, 0.75: no gaps at shoulder or elbow, no hand detachment.
- Draw, full draw, release, cheer, miss and facepalm poses.
- Closed eyes shown directly with the face override.
- Console: no errors.

## Performance baseline

Measured in the in-app browser pane (Chromium, visible, display refresh 120 Hz), local dev server, `tier=strong`, full
animation, 2 runs of 240 frames each. Treat as a baseline for regressions on this machine, not an absolute figure.

|                                                        | V1 `bully`           | V2 `bully2`                            |
| ------------------------------------------------------ | -------------------- | -------------------------------------- |
| Frame interval, median / p95 / p99 / max               | 8.3 ms (earlier run) | 8.3 / 8.6 to 9.1 / 9.2 to 9.4 / 9.4 ms |
| Frames over 20 ms                                      | 0                    | 0                                      |
| Rig update per frame (`seek`, 600 calls), median / p95 | 6.6 / 14.5 ms        | 5.3 / 11.3 ms                          |
| `<image>` elements / SVG nodes                         | 61 / 189             | 65 / 197                               |
| WebP weight (served)                                   | about 191 KB         | about 235 KB                           |
| Load event                                             | 164 ms (earlier run) | 79 ms                                  |
| JS heap after load                                     | not recorded         | 7.7 MB                                 |

Reading it: the frame interval is pinned at the 120 Hz refresh, so it proves there were no dropped frames, not how much
headroom is left. The `seek` figure is the better cost indicator. It includes synchronous DOM updates and a forced
layout, so it overstates real per-frame cost, and V1 against V2 differences are inside the noise. V2 adds 4 images and
8 nodes and no measurable cost. Not measured: low-end mobile hardware. That needs a real device and should be done
before integration into the game.

## Deficiencies that remain

1. **Mixed sharpness.** Arms, hands and arrow at about 3.4 px/u, head, body and bow at 1.75.
2. **Same arm sprite for both sides.** The far arm has no darker or tucked variant.
3. **Grip fist has no channel for the riser.** It is drawn over the riser. It reads correctly, but the riser disappears behind the fist.
4. **Hook paw has no string gap.** The string passes in front of it.
5. **No arrow hole** (the rig draws a dark ellipse).
6. **`sad` eyes** are still V1's. No closed-sad variant is used.
7. **Face extras** (sweat, tear, anger, stars) are not in the rig.
8. **Bow** unchanged, at lower resolution than the new arms.

## Precise requests for what is still needed

All at **3 px per unit**, transparent PNG, one part per image, same style as `hero.png`.

1. **Bow upper limb** and **bow lower limb**, as separate images, 90 × 240 each, joint end flat and cut square so the riser covers it. Includes the nock curl. Request exactly as in `art-requests.md` 1.3.
2. **Bow riser** 40 × 100, with a visible hollow at the front so a fist can sit inside it.
3. **Paw hook** variant with a clear gap between curled fingers and thumb (the string passes through).
4. **Far-side arm pair** (`arm_upper_far`, `arm_fore_far`), 15 percent darker, same size.
5. **Arrow hole** 72 × 72, plus the **face extras** (Batch 2.3).
6. **Front-on target and stand** (Batch 2.1), 520 × 520 and 520 × 380.
7. Batch 3: regenerate **body, head, hat and tail** at 3 px/u so the whole character matches the arms.
