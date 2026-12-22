# BullzEye — live-rig camera glance and ear upgrade

A targeted follow-up to the impatience work, based on the actual production reference exported by Claude at commit `1748756bc815` (branch `bird-v9`). **This is not a replacement character kit.** No new leg, hoof, dust, bow, torso, hat-only, scenery or bird assets are requested.

## Start here
1. Open `qa/head_turn_comparison.png` (live → 25° → front), then `qa/front_blink_comparison.png` and `qa/phone_scale_strip.png`.
2. Open `preview.html` in a browser after extracting the ZIP. It previews the supplied head frames and blink timing; it is not the live game. Use the slider to scrub, compare at phone/desktop size and toggle guides.
3. Read `registration.json` and `QA_REPORT.md`, then use `IMPLEMENTATION_PROMPT.md`.

## What to import
All runtime candidate art is in `sprites/`, one part or face state per transparent PNG. Dots-only guide files live next to the heads/ears; **never ship the guides**. The reference folder is the supplied export (its image containers are WebP, even though the original written brief calls them PNG). QA images are assembled for review only, not production art.

| Folder | Candidate files | Purpose |
|---|---:|---|
| sprites/head | 2 | blank 25° and front head assemblies (hat, feather, horns, ears, fur, muzzle, ring) |
| sprites/face | 11 | front and intermediate open/half/closed eye pairs, neutral/raised brows, neutral front mouth |
| sprites/ears | 3 | exact-pixel near ear cut, locally healed base, separate far ear candidate |
| sprites/head and sprites/ears | 5 guides | same-canvas dots-only marker overlays |
| qa | comparison and individual assembled frames | review only |
| reference | 25 source files | unchanged supplied live-rig brief and WebP masters |

The two heads intentionally contain no eyes, brow or mouth. Their ear, horn, feather and hat are part of the assembly. Disable the existing individual hat, feather, horns, head/ear and base head while an alternate assembly is active; restore the live layers when it ends. Do not insert a second ear on these assembled sprites. The independently split near ear is separately reviewable for the existing three-quarter rig.

## Coordinates

The supplied spec distinguishes the assembled 618 × 708 reference (neck pivot 338.27, 616.23) from the bare 511 × 483 fur master (neck pivot 256.8, 410.2). This package respects both. The whole heads ship at 5 px/u, rig scale 0.35. The eye and brow pairs all retain 130 × 92, pivot (65, 56), scale 0.521; neutral mouth retains 115 × 40, pivot (60.2, 22.7), scale 0.35.

The guides encode seven 4px-diameter magenta marks on each head, including the shared eye/brow overlay anchor (as in the live rig), both individual eye centres, mouth, neck, both ear roots. Exact named positions and derived stage markers are supplied in `registration.json`. These are proposed calibration points, not measurements from the actual game's new implementation.

The previous dust and articulated hoof approach remains authoritative. Do not apply the entire old impatience kit.
