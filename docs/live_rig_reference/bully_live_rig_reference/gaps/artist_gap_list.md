# What needs drawing, in priority order

Everything below must match the **assembled renders in `assembled/`** and the measurements in
`geometry/rig_geometry.md`. It must not match the earlier concept kit or any game screenshot taken
before this export.

The one number to hold on to: **the fur head is 1.24 hat-widths across.** The previous kit's heads
were 1.34–1.58× the live head assembly's width at a matched hat width, and that is why they were
rejected.

## Priority 1 — the camera glance

The game can already move the pupils and blink, but it cannot turn the head, because every head
asset is drawn at one angle and the ear is painted into the head. These five items unlock the real
turn.

| #   | Asset                                            | Form                                                                                                           | Canvas / registration                                                                                       | Closest live file to match                                                                             |
| --- | ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| 1   | **Straight-on head**, 0°                         | whole-head assembly: fur head, hat, feather, both horns, both ears, muzzle, nose ring. No eyes, brow or mouth. | Same canvas and neck-pivot pixel as `assembled/idle_head_open.png`; neck pivot within ±1 stage unit (±5 px) | `art/src/client/shot/art/head.webp` + `hat.webp` + `horn_near.webp` + `horn_far.webp` + `feather.webp` |
| 2   | **Intermediate head**, ≈25° toward screen right  | as above                                                                                                       | as above                                                                                                    | same                                                                                                   |
| 3   | **Front eyes: open, half-closed, closed**        | modular overlay, one sprite holding **both** eyes, exactly as the live ones do                                 | **130 × 92 px, pivot (65, 56)** — identical to every existing eye sprite, so they stay interchangeable      | `art/src/client/shot/art/face_eye_open.webp`, `face_eye_blink.webp`                                    |
| 4   | **Front mouth, neutral**                         | modular overlay                                                                                                | **115 × 40 px, pivot (60.2, 22.7)**                                                                         | `art/src/client/shot/art/face_mouth_flat.webp`                                                         |
| 5   | **Expectant brow** (raised, patient — not angry) | modular overlay                                                                                                | **130 × 92 px, pivot (65, 56)**                                                                             | `art/src/client/shot/art/face_brow_sad.webp` — the only brow that exists today                         |

Naming, to drop straight in: `head_front.webp`, `head_turn25.webp`, `face_eye_front_open.webp`,
`face_eye_front_half.webp`, `face_eye_front_closed.webp`, `face_mouth_front_flat.webp`,
`face_brow_raised.webp`.

Pixel density: draw at **5 px per stage unit** to match the structural parts, i.e. a straight-on
head on roughly the same canvas as `head.webp` (511 × 483). The eye and brow overlays are natively
3.36 px/unit; keeping them on the existing 130 × 92 canvas is more important than raising their
density, because the canvas is what makes them swappable.

### Can the previous kit's heads be edited instead?

No. They are a different design, not a different angle: at a matched hat width the head mass is far
larger, the horns are roughly twice the size and swing out above the ears rather than tucking under
the brim, the fur is a shaggy mane with a scraggly fringe where the live fur is a short even pile,
and the muzzle is wider and flatter. Reshaping all of that is redrawing. Start from the live
assembled renders.

## Priority 2 — the ear

| #   | Asset                  | Why                                                                                                                                                                                                                                                                                                                                                                             |
| --- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 6   | **Near ear, separate** | The ear is painted into `head.webp`, so it cannot move. The rig already has an `ear` marker at (50, 100), a `head/ear` group path wired in `rig.ts`, and a live `pose.rot.ear` channel that `poses.ts` animates — all of it currently moves nothing. Cutting the ear out and supplying it as its own sprite makes an ear flick work with no code change beyond adding the part. |
| 7   | **Far ear**            | Not drawn at all. Needed for any head angle nearer than about 30° to front, and for the straight-on head in item 1.                                                                                                                                                                                                                                                             |

If item 1 is delivered as a whole-head assembly with both ears baked in, item 7 is covered for the
front view but the flick still is not; items 6 and 7 remain worth doing for the baseline head.

## Priority 3 — conditional, do not start yet

| #   | Asset                                   | Condition                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| --- | --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 8   | **Pawing hoof**, drawn to the live hoof | **Probably not needed.** The branch now splits `leg_front.webp` into thigh, shank and hoof and bends it with IK, and in the lab the scrape reads at true phone size (375 px scene, Bully about 110 px tall): the hoof lifts 18 stage units, travels 18, and tips onto its toe, with no visible seam and the split recomposing to the planted sprite exactly at rest. Commission a drawn hoof only if the reviewer judges the bent one too stiff. If so, match `art/src/client/shot/art/leg_front.webp` below native y **293** (the measured fur-to-hoof seam; an earlier note said 297). The live hoof is flat-bottomed and squared with a straight split; the earlier kit's four hoof candidates were rounded and bulbous, which is why all four were rejected. |

## Not needed

The seven dust and grit sprites from the earlier kit were accepted and are being used; no new
effects art is wanted. Nothing in the scenery, target, stand, bow, arms or bird needs touching.
