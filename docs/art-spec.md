# BullzEye art specification: "Bully" and the range

Hand this file to an image-generation model, or to an illustrator. It defines the character, every separable part, the pivots the animation rig needs, the target, the environment, and the delivery format. Section 11 has paste-ready prompts.

The working prototypes are in `concepts/` (open `concepts/index.html` through `npm run dev`). They are the animation reference. The art is meant to replace their vector shapes without changing the motion.

## 1. Recommended approach: modular parts plus swappable faces

| Option                                                    | Verdict                                                                                                                                                                      |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| One sprite sheet of full-body poses                       | Rejected. It cannot aim at a variable angle, draw the bow by an amount, or reach a hand to a variable point.                                                                 |
| Skeletal mesh (Spine, DragonBones)                        | Rejected for now. It adds a runtime and a licence, and the motion we need is two-bone arms.                                                                                  |
| **Modular rigid parts, 2-bone IK arms, face-layer swaps** | **Recommended.** The IK already in `concepts/harness.js` solves joint positions and does not care what is drawn. Each limb segment becomes an image rotated about its joint. |

What stays in code: the bowstring (a line from the limb tips to the nock), the motion trail, particles, rings, the accuracy ring, shadows, and all timing. What becomes artwork: character, bow, arrow, target, environment, flare and confetti sprites.

Known risk: generation models are unreliable at producing consistent separable parts. Section 10 gives a delivery workflow that tolerates that. The first deliverable to check is the assembled hero (Sheet H), then the parts sheets.

## 2. Style bible

**Character: Bully.** A small, confident, slightly overeager young bull who thinks he is a legendary outlaw archer. Warm, cheeky, easily flustered. Think "hero in his own mind". Original design. Do not echo any existing film or game character. No fox, no Disney Robin Hood look.

**Silhouette first.** It must read as a solid black shape at 64 px tall: big head, two horns, feathered pointed cap, round muzzle with a gold nose ring, stocky body, short legs.

**Proportions.** About 2.7 heads tall. The head is a wide rounded form with a large muzzle. The torso is a rounded trapezoid. Arms are short and thick. Legs are short with chunky hooves.

**Rendering.**

- Polished modern mobile-game illustration. Clean vector-like shapes with soft painterly shading.
- Three tones per material: base, shade, highlight. One soft top-left key light and a thin cool rim light on the right.
- Subtle fur texture suggested by a few short strokes, not a noise pattern.
- A single warm dark-brown contour on the outside of each part, about 2.5 units thick, and thinner internal lines. See section 3 for units.
- No pure black, no pure white. No gradients that band. No glossy plastic look.
- Cohesive with the bow, arrow, target and environment. They share the same line weight and light direction.

**Mood.** Playful and warm. Celebrations can be exaggerated and silly. Disappointment is comic, never grim.

**Palette** (starting values; the generator may shift saturation slightly but must keep hue families):

| Role                                            | Hex                               |
| ----------------------------------------------- | --------------------------------- |
| Fur base / shade / light                        | `#cf8f58` / `#b0713f` / `#e6b27c` |
| Muzzle                                          | `#f3bca3`                         |
| Horn / horn shade                               | `#f7edd3` / `#dcc99c`             |
| Tunic base / shade / light                      | `#2f7a5b` / `#235f46` / `#43936f` |
| Belt / hoof                                     | `#5d3a22` / `#3a251a`             |
| Gold                                            | `#f1b52e`                         |
| Feather and arrow fletching (the player colour) | `#e2472b`                         |
| Contour                                         | `#2a1913`                         |
| Target navy / ivory / sky blue                  | `#243b57` / `#f7f0dc` / `#4f93bf` |
| Wood                                            | `#94603a` and `#6e4426`           |

The artwork must read on both a light sky (`#cfe4ee`) and a night sky (`#16283b`). Do not rely on a pale outline for separation.

## 3. Units, coordinates and file rules

- The stage is **400 × 330 logical units (u)**. Origin top-left, x right, y down.
- Deliver all art at **3×**: 1 u = 3 px. A 100 u part is 300 px wide.
- Parts are tightly cropped to their pixels plus a 3 px transparent margin. Do not pad to a common canvas, except where a section says "fixed canvas".
- Character faces **right**: torso three-quarter front, head in profile looking right, bow arm extended toward the target on the right, draw arm folded back on the left. Right-handed archer. The viewer sees the archer's front.
- Format: **WebP lossless with alpha** for delivery, plus the **PNG master**. Target total size of all parts under 600 KB after WebP.
- Names are lower-case snake_case with a folder prefix, for example `bully/forearm_draw.webp`.
- Pivot positions and anchors in this document are in assembled-pose coordinates, section 4. I will set exact pivots with a rig tool after delivery, so the artist does not draw markers.

## 4. Character: assembled neutral pose

Assembled canvas: **240 × 260 u** (720 × 780 px). Ground line at y = 250. This is the reference pose all parts must fit when stacked in z-order. Numbers below are where each joint should sit in that pose.

| Joint                          | Position (u)      |
| ------------------------------ | ----------------- |
| Neck pivot (head rotates here) | 68, 134           |
| Head centre                    | 70, 100           |
| Bow-arm shoulder               | 95, 146           |
| Draw-arm shoulder              | 41, 146           |
| Tail root                      | 48, 196           |
| Ear pivot                      | 50, 100           |
| Feather pivot                  | 62, 56            |
| Left hip / right hip           | 52, 212 / 84, 212 |
| Hoof soles                     | y = 252           |

Bone lengths the IK relies on: **upper arm 36 u, forearm 38 u**, measured joint to joint. The art for each segment must be drawn straight, with its long axis horizontal, pointing right, and its length matching those numbers (including the rounded ends).

Neutral pose for the assembled reference: standing, feet apart, bow arm straight toward the right at shoulder height, draw arm bent with the hand near the cheek.

## 5. Character parts

Each part is its own transparent image. "Pivot" is where it rotates and where the previous bone attaches. The rig draws layers in this order (back to front): `env, stand, board, bird, body, head, arms, bow, arrow, paws, fx`. Inside a layer, parts are ordered by their `z`. **Arms and paws draw above the head group** (tested: with the arms behind the head, the raised cheer and facepalm poses are hidden by the muzzle).

File names below are the placeholder set's names. A replacement set must use the same names (extension `.png` or `.webp`, set in the manifest). Pivots listed are what the placeholder uses. They can be changed in the pivot tool, so an image does not have to match them exactly.

| Layer | z   | File                                                                      | Content                                                              | Pivot                                               | Size (u)                      |
| ----- | --- | ------------------------------------------------------------------------- | -------------------------------------------------------------------- | --------------------------------------------------- | ----------------------------- |
| body  | 1   | `tail`                                                                    | Tail with fur tuft, hanging down-left. Swings about its root.        | root, top-right                                     | 30 × 60                       |
| body  | 2   | `leg_back`                                                                | Back leg with hoof, straight                                         | hip, top centre                                     | 26 × 62                       |
| body  | 3   | `leg_front`                                                               | Front leg with hoof                                                  | hip, top centre                                     | 26 × 62                       |
| body  | 4   | `quiver`                                                                  | Quiver with 3 fletched arrows, tilted back                           | static                                              | 50 × 70                       |
| body  | 5   | `torso`                                                                   | Tunic, belt, buckle, scalloped hem, collar. No arms.                 | static                                              | 76 × 90                       |
| head  | 1   | `horn_far`                                                                | Far horn, peeking behind the cap                                     | base                                                | 30 × 40                       |
| head  | 2   | `ear`                                                                     | Ear, hanging back and slightly down. Flicks.                         | root, right edge                                    | 32 × 26                       |
| head  | 4   | `head`                                                                    | Skull, muzzle, nostril, gold nose ring. **No eyes, brows or mouth.** | neck, bottom centre                                 | 86 × 70                       |
| head  | 6   | `cap`                                                                     | Pointed hat base, no feather                                         | static, in head group                               | 76 × 52                       |
| head  | 7   | `feather`                                                                 | Long swooping feather with quill line. Sways.                        | root                                                | 70 × 40                       |
| head  | 8   | `horn_near`                                                               | Near horn, crescent, thick base                                      | base                                                | 36 × 58                       |
| head  | 9+  | `face_*`                                                                  | See section 6                                                        | anchors                                             | n/a                           |
| arms  | 1-4 | `arm_draw_upper`, `arm_draw_fore`, `arm_bow_upper`, `arm_bow_fore`        | Straight segment, horizontal, pointing right                         | shoulder or elbow end, **centred on the thickness** | 36+caps × 18 and 38+caps × 18 |
| bow   | 1-3 | `bow_limb_upper`, `bow_limb_lower`, `bow_riser`                           | Bow in three pieces, drawn vertical                                  | joint at the riser                                  | see section 7                 |
| arrow | 1-3 | `arrow_flight`, `arrow_stuck`, `arrow_hole`                               | See section 7                                                        | tail / impact point                                 | see section 7                 |
| paws  | 1   | `paw_grip`, `paw_hook`, `paw_relaxed`, `paw_fist`, `paw_open`, `paw_flat` | Mitt states, all facing right                                        | wrist                                               | 14 × 14                       |

**Paws.** A paw is a fur mitt with a hint of hoof, not a human hand. States: grip (around the bow), hook (three fingers on the string, seen from the side), relaxed, fist (victory), open (cheering), flat (facepalm).

**Arm segments and seams (tested).** The arm is two straight segments per arm, rotated about joints that inverse kinematics solves each frame. Two rules came out of testing:

1. Both ends of every segment are fully rounded and opaque. A square end shows a gap on the outside of a bent elbow.
2. If the art has a dark outline, put the outline on the **outside only** and keep it the same width on every arm segment. The rig draws each arm segment twice: whole, and again with the outline eroded away (an SVG filter, `joinFix` in the manifest = outline width in u). The result is one continuous outer contour and no dark line across the elbow or shoulder. For art with no outline (or a very thin one) set `joinFix` to 0 or delete it.

Fixed-pose torso variants are not needed. Squash and lean are done in code.

## 6. Faces: swappable layers

The base head has no features. Features are separate sprites on a **fixed canvas each**, centred on the anchor, so swapping never needs repositioning.

Anchors in the assembled pose: **eye (86, 91) u, brow (85, 76) u, mouth (101, 120) u.**

| Layer  | Fixed canvas | Variants (all required)                                                                                                                                                                                                    |
| ------ | ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Eye    | 40 × 40 u    | `open`, `focus` (heavy upper lid, aiming), `wide` (shocked, tiny pupil), `happy` (closed upward arc), `sad` (droopy lid, big shiny pupil), `blink`, `squeeze` (wincing chevron), `star` (celebrating, star pupil), `dizzy` |
| Brow   | 40 × 24 u    | `neutral`, `focus` (inner end low), `happy` (raised arc), `sad` (inner end high), `wide` (high), `smug` (one raised)                                                                                                       |
| Mouth  | 56 × 40 u    | `flat`, `press` (tight), `smile`, `smirk`, `grin` (open, teeth and tongue), `cheer` (huge open), `frown`, `wobble`, `o`, `tongue` (sticking out), `gritted`                                                                |
| Extras | own canvas   | `sweat_drop` (falls), `blush` (cheek patch), `tear` (single comic tear), `anger_mark`, `sparkle`                                                                                                                           |

All eyes are for the near eye only. The far eye is hidden by the profile.

## 7. Bow, string and arrow

The bow limbs flex when drawn. The string is **code-drawn** (a line), so do not paint a string.

| File                  | Content                                                                       | Pivot                    |
| --------------------- | ----------------------------------------------------------------------------- | ------------------------ |
| `bow/riser.webp`      | Grip and centre section with leather wrap and brass details, vertical         | centre of grip           |
| `bow/limb_upper.webp` | Upper limb, tip curves back toward the archer, with a string notch at the tip | joint with riser, bottom |
| `bow/limb_lower.webp` | Lower limb, mirror of upper                                                   | joint with riser, top    |

Total bow height at rest: **124 u**. The limbs rotate about the riser by up to about 9° as the bow is drawn. String-notch positions are found by the rig tool.

| File                      | Content                                                                                                           | Notes                                                                    |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `arrow/arrow_flight.webp` | Side view, pointing right: steel head, wooden shaft, 3-vane fletching in `#e2472b` with a cream stripe, gold nock | **70 u × 14 u.** Pivot at the tip. The shaft is straight and horizontal. |
| `arrow/arrow_stuck.webp`  | The same arrow seen from behind as it sits in the board: three vanes in a star, short stub of shaft               | 34 × 34 u, pivot at the centre                                           |
| `arrow/hole.webp`         | A small dark puncture decal for the hit point                                                                     | 16 × 16 u                                                                |

## 8. Target

The scoring face is a **circle of radius 84 u**. Rings must follow these band edges exactly, as fractions of that radius. They map one-to-one onto the accuracy tiers (section 12):

| Band         | Outer edge  | Colour                   | Tier      |
| ------------ | ----------- | ------------------------ | --------- |
| Centre spot  | 0.05        | gold, with a small cross | 100%      |
| Gold         | 0.22        | `#f4b72e`                | 90–99%    |
| Red          | 0.44        | `#e2472b`                | 75–89%    |
| Blue         | 0.68        | `#4f93bf`                | 50–74%    |
| Ivory        | 1.00        | `#f7f0dc`                | 25–49%    |
| Off the face | beyond 1.00 | n/a                      | under 25% |

Files:

- `target/board_face.webp`: the face only, a **168 u diameter circle** (504 px), thin dark ring lines, painterly shading, a soft highlight arc at the top left. No stand.
- `target/board_rim.webp`: the wooden or straw rim as a ring that fits around the face, 192 u outer diameter, with a transparent centre.
- `target/stand.webp`: an easel with two splayed front legs and a rear prop, 90 u wide, 80 u tall, behind the board. A separate `target/post.webp` is not needed.
- The board shakes about a pivot at its base. Pivot is the centre of the stand top.

## 9. Environment and effects

Stage 400 × 330 u, delivered at 1200 × 990 px. All layers full canvas and transparent where empty, except sky.

| File                                           | Content                                                                                 |
| ---------------------------------------------- | --------------------------------------------------------------------------------------- |
| `env/sky_day.webp`, `env/sky_night.webp`       | Opaque sky gradients with soft shapes                                                   |
| `env/clouds_day.webp`, `env/clouds_night.webp` | 3 clouds, transparent, separately placeable                                             |
| `env/hills_far.webp`, `env/hills_near.webp`    | Rolling hills, day and night variants (`_day`, `_night`)                                |
| `env/ground_day.webp`, `env/ground_night.webp` | Foreground meadow, horizon at y ≈ 296 u, with tufts and a flower or two                 |
| `env/bird_sheet.webp`                          | Small yellow bird: sitting, then 4 flap frames, on a 5-cell strip (each cell 40 × 40 u) |

Effects (sprites; everything else is drawn in code):
`fx/star_flare.webp` (four-point glint, 48 × 48 u), `fx/confetti_sheet.webp` (8 shapes: rectangle, dot, star, curl, in the palette), `fx/dust_puff.webp`.

Day and night versions differ in colour only, so layer positions are identical.

## 10. Delivery format and workflow

Generation models cannot be trusted to emit clean layered parts directly, so the workflow is staged:

1. **Sheet H, hero.** One assembled image of Bully in the neutral pose, plus a second image in the bullseye-celebration pose, plus a third in the miss pose. These lock the design. Review before anything else.
2. **Sheet P, parts.** The same character disassembled into separate parts laid out on a **6-column × 4-row grid**, each part inside a 600 × 600 px cell, on flat chroma green `#00FF00`, generous spacing, no overlap, no shadows. Cell order follows the z-table in section 5.
3. **Sheets F1, F2, F3, face parts.** Eyes in a 3 × 3 grid, brows in a 3 × 2 grid, mouths in a 4 × 3 grid, same cell size, same chroma green.
4. **Sheet B, bow and arrow**, **Sheet T, target**, **Sheets E, environment**.
5. I slice each sheet by grid position, remove the green, trim, name the files, set pivots in a rig tool, and write `public/art/manifest.json`. If a part is inconsistent with the hero, I will say which and you can regenerate that cell only.

If the generator cannot hold consistency across sheets, give it the hero image as a reference and reuse the same seed or character-reference setting for every sheet.

**Manifest** (I write it; for reference):

```json
{
  "bully/forearm_draw": { "file": "bully/arm_draw_fore.webp", "w": 38, "h": 17, "pivot": [8, 8.5] },
  "face/eye_open": { "file": "face/eye_open.webp", "anchor": [86, 91] }
}
```

Acceptance checks before I integrate:

- Every part sits correctly in the assembled neutral pose when stacked at its anchor.
- Arms segments are straight and length-correct to within 1 u.
- Edges are clean at 3×, with no green fringe.
- All faces swap without the head shape changing.
- Silhouette reads at 64 px.

## 11. Paste-ready prompts

**Master style prompt (prefix every sheet with this):**

> Original character "Bully", a small cheeky young bull archer, anthropomorphic, about 2.7 heads tall, big rounded head with a wide pink muzzle and a gold nose ring, two cream crescent horns, warm tan fur, wearing a deep-green scalloped-hem tunic with a brown belt and gold buckle, and a pointed green feathered outlaw cap tilted back with one long red feather. Modern polished mobile-game mascot illustration: clean shapes, soft painterly shading with three tones per material, soft top-left key light, thin cool rim light, a single warm dark-brown outer contour of consistent weight, subtle short-stroke fur hints. Playful, warm, confident, slightly overeager. Palette: tan fur, green tunic, red feather, gold accents, cream horns. Not pixel art, not 3D, not photoreal, no text, no watermark, no pure black, no pure white. Original design, not resembling any existing film or game character.

**Sheet H prompt:**

> [master style prompt] Full-body character sheet on a plain pale background: Bully standing three-quarter front, head in profile facing right, bow arm extended to the right holding a recurve bow, draw arm bent with the hand at the cheek, short sturdy legs with hooves. Then the same character in the same pose cheering with the bow thrown overhead and mouth wide open, and a third panel with him wincing, one paw over his eyes, bow hanging, a sweat drop. Same proportions and colours in all three.

**Sheet P prompt:**

> [master style prompt] A disassembled parts sheet of the same character on a flat pure green (#00FF00) background, 6 columns by 4 rows, every part isolated in its own cell with wide margins, nothing overlapping, no shadows, all parts drawn flat and unrotated. Parts in reading order: tail, back leg, front leg, quiver with three arrows, torso (tunic only, no arms), upper arm (straight, horizontal, pointing right), forearm (straight, horizontal, pointing right), upper arm, forearm, far horn, ear, head with no eyes, brows or mouth, pointed cap without the feather, long feather, near horn, six paws (grip, hook, relaxed, fist, open, flat).

**Faces prompt:**

> [master style prompt] Facial feature sprites for the same character, drawn alone on flat green, one per cell: [list the eye, brow or mouth variants from section 6]. Each centred in its cell, same scale, same line weight.

**Bow, target, environment prompts** follow the same pattern: restate the master style, name the exact parts from sections 7–9 in order, require a flat green background (or full-bleed for sky), and state the target ring fractions and colours verbatim.

## 12. Scoring and where the arrow lands

Findings from the code (`target.tsx`, `score.ts`, `data/scoring.json`):

- Accuracy is `100 × 0.5^(error / 0.2)`, where error is in decades (a factor of 1.58 per halving).
- The current board puts the arrow at `radius = R × error / 0.8`, with rings at 0.14, 0.30, 0.50, 0.75 and 1.0.
- That makes ring edges fall at accuracies of **68, 43, 25, 12.5 and 6**. Half marks (accuracy 50) sit in the second ring, and an arrow 6 times off the answer is still on the board. The board is far too generous and the rings do not match the score tiers or the share squares (80 / 50 / 20).

Recommended fix, which changes drawing only and leaves scoring untouched: place the arrow by **accuracy**, with a continuous piecewise-linear map whose breakpoints are the tier edges, and draw the board rings at the same fractions (section 8).

| Accuracy | Radius (fraction of the face) |
| -------- | ----------------------------- |
| 100      | 0                             |
| 90       | 0.22                          |
| 75       | 0.44                          |
| 50       | 0.68                          |
| 25       | 1.00                          |
| 24       | 1.15 (just off the face)      |
| 0        | 1.6                           |

The crowd's dashed ring uses the crowd's accuracy through the same map, so "inside the ring" still means "beat the crowd". The Done screen's five arrows use it too. The direction (above or below the bullseye) still comes from whether the guess was too high or too low.

One related choice for you: the share-square thresholds (80 / 50 / 20 in `data/scoring.json`) will no longer line up with the visual tiers (90 / 75 / 50 / 25). Aligning them changes the shared text output, so I have not changed it.

## 13. Rig test findings (placeholder run)

Found while running the placeholder set through the rig:

- **Z-order**: arms and paws above the head (section 5).
- **Seams**: outline-erode second pass for arm segments (section 5). The head, ear, cap and feather need no such treatment because their overlaps are intentional.
- **Pivots matter more than shapes.** A part with a pivot a few pixels off still looks right at rest and visibly wobbles during rotation (head tilt, tail swing, arm bend). Check every rotating part with the pivot tool's `sweep` pose.
- **Stuck arrow**: the arrow is two images. `arrow_flight` (long) flies. At impact the rig swaps to `arrow_stuck` (short, shaft stub plus fletching, not stretched) and places `arrow_hole` under it on the face. Do not draw one long arrow and expect it to be cropped.
- **Face parts are placed on anchors**, not on the head image. If the head is redrawn with a different face position, move the `eye`, `brow` and `mouth` markers, not each image.
- **Bird** is a single strip of five 40 u cells (sit, four flap frames). One image.
- **Image format**: PNG and WebP both load (the manifest names the file). Keep PNG masters.
- **Ring colours** in the placeholder board are the proposed accuracy bands (gold 90-99, red 75-89, blue 50-74, ivory 25-49), which differ from the current game board. This is display only. Production scoring and share thresholds are not changed.
- **AI-generated art licence.** Record the model, version and prompts in a credits file. Copyright protection for fully AI-generated images is uncertain, and some model terms limit commercial use. Check the terms of the tool you use before shipping.

## 14. Findings from the approved art kit (`bully` set)

Tested by running the kit through `scripts/artkit/` and the rig (`?set=bully`). The kit is the artistic authority; these notes are technical.

- **The design works as a rig.** A three-quarter head with a blank muzzle, swappable paired eyes and brows, and swappable muzzle overlays (mouths), on a front-facing torso, kept the look of `reference/hero.png` through the draw, release, bullseye, miss and facepalm animations.
- **Faces are paired, not single.** Eyes and brows are delivered as one image per pair (near eye full, far eye foreshortened). Mouths are whole muzzles including the nose ring, laid over the head's blank muzzle at about 0.85 scale. The rig needs no change: each pair is one sprite on the `eye` or `brow` marker. The old single-eye placeholders are replaced.
- **Paws and arms.** A baked bent arm (with cuff and glove) cannot be driven by two-bone inverse kinematics. The prototype cuts it in two at the elbow with a 10 px cross-fade and removes the glove. This is readable in every pose tested, but straight limb segments (Batch 1 in `art-requests.md`) are the real fix. The sleeve cuff and the glove must stay on separate parts.
- **`joinFix` is off for this set.** The outline-erosion pass was written for flat vector parts. With painted fur the outline is about 1 px and soft, there is nothing to erode, and renders with and without it were indistinguishable. The cross-faded cut replaces it. Keep `joinFix` for hard-outline sets only.
- **Unit.** Each set declares its own pixels-per-unit (`unit` in the manifest). The kit is 1.75; the spec target remains 3. Parts from different kit sheets were drawn at different scales (bow, eyes, mouths, target) and carry a per-part `scale` in the manifest. Masters are never resampled.
- **Painted ring edges.** The kit target's rings sit at 22 / 40 / 58 / 79 / 100% of the face radius (gold, red, blue, navy, ivory). The preview's `Painted rings of this art set` mode uses these edges. The proposed accuracy bands (gold 90-99, red 75-89, blue 50-74, ivory 25-49) are close but have no navy band. This is a display-only comparison. Production scoring and share thresholds are unchanged.
- **Cutting the sheets.** The kit crops are on a cream paper background. The cutter finds the background by flood fill from the edge, solves a soft alpha on a 3 px band, removes the paper colour from edge pixels and clears enclosed paper pockets. It removed all halos on a dark background except some single cream pixels along the feather barbs.
- **Problems in the supplied crops.** Environments have a caption painted in. The target has a loose second A-frame welded to its foot and a pale ground shadow (both cut). The bow in `equipment.png` has an enclosed pocket if its string is kept, so the unstrung bow is used.
- **Bow.** The bowstring and string-tension flex stay in code. The kit bow is cut at the grip, and the kit's separate grip wrap is laid over the cut.
- **Stuck arrow.** The stuck arrow is the rear 47% of the flight arrow, faded out at the cut, over a code-drawn hole. A painted hole (Batch 2.5) will replace it.
