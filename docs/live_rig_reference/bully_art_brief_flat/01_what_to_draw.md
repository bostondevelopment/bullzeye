# What to draw, in priority order

Everything must match `10_MATCH_THIS_head_open.png` and the measurements in
`03_geometry_and_numbers.md`. It must not match any earlier concept kit or any game screenshot
taken before this export.

The one number to hold on to: **the fur head is 1.24 hat-widths across.**

---

## Priority 1 — the camera glance

The game can already move the pupils and blink, but it cannot turn the head, because every head
asset is drawn at one angle and the ear is painted into the head. These five items unlock the real
turn. Read `02_how_it_will_be_used.md` for how each is animated.

| #   | Asset                                            | Form                                                                                                               | Canvas / registration                                                                                | Match against                                                                                                           |
| --- | ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| 1   | **Straight-on head**, 0°                         | whole-head assembly: fur head, hat, feather, both horns, both ears, muzzle, nose ring. **No eyes, brow or mouth.** | same canvas and neck pivot as `10_MATCH_THIS_head_open.png`; neck pivot within ±1 stage unit (±5 px) | `20_master_head.png`, `21_master_hat.png`, `22_master_horn_near.png`, `23_master_horn_far.png`, `24_master_feather.png` |
| 2   | **Intermediate head**, ≈25° toward screen right  | as above                                                                                                           | as above                                                                                             | same                                                                                                                    |
| 3   | **Front eyes: open, half-closed, closed**        | modular overlay, one sprite holding **both** eyes, as the live ones do                                             | **130 × 92 px, pivot (65, 56)** — identical to every existing eye sprite                             | `25_master_face_eye_open.png`, `26_master_face_eye_blink.png`                                                           |
| 4   | **Front mouth, neutral**                         | modular overlay                                                                                                    | **115 × 40 px, pivot (60.2, 22.7)**                                                                  | `27_master_face_mouth_flat.png`                                                                                         |
| 5   | **Expectant brow** (raised, patient — not angry) | modular overlay                                                                                                    | **130 × 92 px, pivot (65, 56)**                                                                      | `28_master_face_brow_sad.png`, the only brow that exists today                                                          |

**Plus, with each of items 1 and 2, a guides file.** Same canvas, same size, transparent, nothing
on it but a small dot at the neck pivot, both eye centres, the mouth centre, the brow centre and
where each ear attaches. `18_EXAMPLE_guides_overlay.png` shows one. This is the single cheapest
thing you can do to save us a week.

Filenames to deliver, which is what the code will expect: `head_front.png`, `head_turn25.png`,
`face_eye_front_open.png`, `face_eye_front_half.png`, `face_eye_front_closed.png`,
`face_mouth_front_flat.png`, `face_brow_raised.png`, and `<name>_guides.png` for each head.

Draw at **5 px per stage unit** to match the structural parts — a straight-on head on roughly the
same canvas as the live head, 511 × 483. The eye and brow overlays are natively 3.36 px/unit;
**keep them on the existing 130 × 92 canvas** rather than raising their density. The canvas is what
makes them swappable at runtime.

### Specific to the front view

The live three-quarter head shows both eyes in one sprite with the far eye foreshortened to 0.60 of
the near one, and the pair sits 22.2 units right of the head's centre. On a front head **both eyes
are the same size and the pair is centred**. That is a different drawing, not a reflection — which
is why item 3 is its own sprite.

### Can the earlier kit's heads be edited instead?

No. They are a different design, not a different angle. At matched hat width the head mass is far
larger, the horns are roughly twice the size and swing out above the ears instead of tucking under
the brim, the fur is a shaggy mane with a scraggly fringe where the live fur is a short even pile,
and the muzzle is wider and flatter. Reshaping all of that is redrawing. Start from
`10_MATCH_THIS_head_open.png`.

---

## Priority 2 — the ear

| #   | Asset                           | Why                                                                                                                                                                                                                                                                                                                       |
| --- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 6   | **Near ear, as its own sprite** | The ear is painted into the head, so it cannot move. The rig already has an `ear` marker, a `head/ear` group and a live rotation channel that the idle animates — all of it currently moves nothing. Cut the ear out, complete the fur behind it, and an ear flick works with no code change beyond registering the part. |
| 7   | **Far ear**                     | Not drawn anywhere in the game. Needed for any head angle nearer than about 30° to front, so items 1 and 2 need it whether it ships separately or baked in.                                                                                                                                                               |

Note from `18_EXAMPLE_guides_overlay.png`: **the existing `ear` marker is a placeholder.** It sits
about 100 px below and right of where the ear is actually drawn, because nothing uses it. Mark the
true attachment point on your guides file and we will move it.

---

## Priority 3 — conditional, do not start

| #   | Asset           | Condition                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| --- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 8   | **Pawing hoof** | **Probably not needed.** The front leg is now split into thigh, shank and hoof from the existing art and bent with IK, and it reads at true phone size with no visible seam. Only if the reviewer judges the bent one too stiff. If so, match the lower third of the front leg below native y **293**, the measured fur-to-hoof seam. The live hoof is flat-bottomed and squared with a straight split; an earlier kit's four hoof candidates were rounded and bulbous, which is why all four were rejected. |

---

## Not wanted

No dust or effects art — the seven dust and grit sprites from the earlier kit were accepted and are
in use. Nothing in the scenery, target, stand, bow, arms, torso, tail or bird needs touching.
