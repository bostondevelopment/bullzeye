# Art kit V3: complete technical requirements

Everything still needed to move the `bully2` rig from "good parts, mixed sharpness" to a consistent, production-quality
character and range. Written after integrating kit V2 (`docs/art-v2-integration.md`). Supersedes the open items in
`docs/art-requests.md`.

**Authoritative reference:** `docs/bullzeye_art_kit/reference/hero.png`. Secondary references: `docs/bullzeye_art_kit_v2/reference/spec_sheet.png`
(part overview, palette), `sheet_a.png`, `sheet_b.png` (poses, faces, props), and the layout guides in `docs/art-v3-guides/`.
Where this file and the hero disagree about _how something looks_, the hero wins. Where they disagree about _size,
pivot or layering_, this file wins.

## 0. Goal and order of work

The arms, hands and arrow (V2) are already at about 3.4 px/u. The head, body, bow, board and scenery are at about 1.75
px/u or less (scenery about 0.5). The character reads as two different paintings. V3 fixes that, in this order:

| Batch                | Contents                                                                                                    | Why this order                                                         |
| -------------------- | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| **V3-A Character**   | head, face sets, hat, feather, horns, ears, torso, outfit, legs, tail, quiver, plus two assembly references | Sets the look every other batch must match. Biggest visible gain.      |
| **V3-B Props**       | bow limbs, riser, grip and hook paws, target face, stand, arrow hole                                        | Mechanical parts that touch the animation.                             |
| **V3-C Environment** | day and night scenery layers                                                                                | Largest files, lowest risk, can be done after the character is locked. |
| **V3-D Effects**     | face reaction effects                                                                                       | Small, last.                                                           |

Please deliver batch by batch so each can be integrated and checked before the next is generated.

## 1. Rules for every file

- **Scale: 3 px per rig unit (u)**, exactly. Delivering at exactly 2x that (6 px/u) is also accepted and will be downsampled. No other scale, and **no upscaled low-resolution images**: every pixel must be real painted detail.
- **PNG-24 with straight (non-premultiplied) alpha.** Transparent background unless the file is marked _opaque_. No paper colour, no checkerboard, no baked ground shadow, no outer glow, no drop shadow, no caption or label, no neighbouring parts in frame.
- **Edges:** anti-aliased, fully opaque inside, no halo or fringe of any background colour. Do not fade or blur the cut end of a limb or the root of a horn.
- **Canvas:** the exact size listed (part size in u times 3, plus a 6 px transparent margin on every side). If a generator cannot hit the size, keep proportions, add margin evenly, and state the actual size in the filename report; I normalise it.
- **Orientation:** the character faces **right** (toward the target). Side or three-quarter view as in the hero. No perspective tilt. Neutral upright pose for every body part.
- **Style lock (same as the hero):** warm dark-brown contour `#2a1913` at one consistent weight (about 3 px at 3 px/u), painterly fur texture, three-tone shading, **top-left key light**, soft rim light from the right, no pure black, no pure white.
- **Palette (match, do not reinterpret):** fur `#cf8f58`, muzzle `#f3bca3`, horn and sleeve cream `#f7edd3`, tunic `#2f7a5b`, belt and hoof `#5d3a22`, gold `#f1b52e`, feather `#e2472b`, outline `#2a1913`.
- **Consistency over novelty.** Generate every character part from the same style prompt and the same reference images. If a part comes out in a different rendering style from the hero (flatter, glossier, more or less texture, different outline weight), it is rejected even if the shape is right.
- **Filenames** exactly as listed, lower case, `.png`. Put each batch in its own folder, e.g. `docs/bullzeye_art_kit_v3/batch_a/`.
- **Pivot** is the point in the delivered canvas (pixels, origin top-left, x right, y down) around which the part rotates or attaches. It is a target: I fine-tune it in the calibration tool, so ±6 px is fine. **Connection points** are where one part meets another, in the same pixel space.
- Parts that meet must **overlap by the stated amount** and the overlapped end must be painted as plain continuation (fur, cloth), never an outline cap. The part drawn on top hides the seam.

## 2. What needs new artwork and what can be derived

Doing a derivation costs nothing and keeps both halves consistent, so wherever a controlled transform gives an
acceptable result, I derive it. New artwork is requested only where a transform cannot produce it.

### 2.1 Derived by me, no artwork needed (all done in the build scripts)

| Asset                                                                        | Derived from              | Transform                                                                       | Review rule                                                                 |
| ---------------------------------------------------------------------------- | ------------------------- | ------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Far-side upper arm and forearm (`arm_*_far`)                                 | V2 near arms              | multiply RGB by 0.80, saturation 0.90, 12 percent blend toward `#3a2418`        | Replace with new art only if it looks like a flat dark cut-out.             |
| Far-side paws (all)                                                          | near paws                 | same transform                                                                  | same                                                                        |
| Far horn and far ear                                                         | near horn and near ear    | mirror horizontally, same darkening                                             | A mirrored highlight on a horn is not visible at game size.                 |
| Far leg (`leg_back`)                                                         | near leg                  | darken, shift 14 px, optional 3 percent narrower                                | Request new art only if the hooves look cloned.                             |
| Lower bow limb                                                               | upper limb                | vertical mirror                                                                 | Request new art if the mirrored lighting is visible against the upper limb. |
| `arrow_stuck`                                                                | `arrow_flight` (V2)       | crop and fade, already done                                                     | none                                                                        |
| `eyes_blink`                                                                 | `eyes_closed`             | same image                                                                      | none                                                                        |
| Blush patches                                                                | skin colour               | soft radial gradient in code, tinted from the muzzle colour                     | Painted version only if gradient looks cheap.                               |
| Sparkle sizes and rotations                                                  | one painted sparkle       | scale, rotate, opacity                                                          | none                                                                        |
| Night scenery, first pass                                                    | day scenery               | controlled colour grade (cool shift, lower value, warm window lights masked in) | **Fallback**: if it does not pass review, request §6.2 as painted art.      |
| Board shadow, ground shadow, string, trail, particles, rings, dimension line | code                      | already code-drawn and stay so                                                  | none                                                                        |
| Arm, paw and arrow art from V2                                               | already at about 3.4 px/u | **retained as is**                                                              | none                                                                        |

### 2.2 Genuinely new artwork required

Everything in sections 3 to 7 not listed above. Summary:

| Group                                              | Files       | Count | Priority       |
| -------------------------------------------------- | ----------- | ----- | -------------- |
| Assembly references                                | 2           | 2     | A, first       |
| Head, near ear, near horn, forelock                | 4           | 4     | A              |
| Face sets: eyes, brows, mouths                     | 10 + 7 + 11 | 28    | A              |
| Hat and feather                                    | 2           | 2     | A              |
| Body: torso, hem, front leg, tail, quiver          | 5           | 5     | A              |
| Bow limb, riser, grip and hook paws                | 1 + 1 + 3   | 5     | B              |
| Target face, stand, arrow hole                     | 3           | 3     | B              |
| Environment day (4 layers + clouds)                | 5           | 5     | C              |
| Environment night (only if the grade fails review) | 5           | 5     | C, conditional |
| Effects                                            | 10          | 10    | D              |

## 3. Batch V3-A: character

### 3.1 Assembly references (deliver first, they are the registration key)

| File                    | Canvas    | Content                                                                                                                                                                                                                               |
| ----------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ref_bully_neutral.png` | 800 x 800 | The whole character in the neutral, front-of-target stance, **all parts assembled**, eyes open, mouth flat, hat and feather on, no bow, no arrow, arms relaxed down along the torso. Opaque or transparent. Feet baseline at y = 760. |
| `ref_bully_head.png`    | 480 x 400 | The head only, assembled with hat, feather, horns, ears, eyes, brows and muzzle, neutral. **Neck pivot at (240, 330).**                                                                                                               |

Every separate part below must be a clean extraction of what is painted in these two images (same drawing, same
colours, same shading). I use them to register each part, so a part that differs from the assembly cannot be placed. Do
not redesign the character between the reference and the parts.

### 3.2 Head group. Pivot for the whole group is the neck join (the point where the chin meets the collar).

All head parts are given **relative to the neck pivot** so they can be registered against `ref_bully_head.png`:
x right, y down, in pixels, neck = (0, 0). (Equivalent to the manifest markers.)

| File                | Canvas (px) | Pivot in canvas          | Connection point(s), relative to the neck                                                                                                                         | Layer (back to front) | Notes                                                                                                                                                                                                                                     |
| ------------------- | ----------- | ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `head_base.png`     | 312 x 240   | neck join **(158, 198)** | eye centre (12, -79); brow centre (12, -120); muzzle centre (77, -34); hat seat (-3, -199); feather seat (-48, -209); ear roots (-60, -66) far and (50, -70) near | 4                     | Fur head with **no** horns, ears, hat, feather, eyes, brows, nostrils, mouth or muzzle highlight. The muzzle area is plain fur (it is covered by the mouth overlays). The lower edge is a plain fur cut hidden under the collar by 15 px. |
| `head_forelock.png` | 189 x 132   | base centre (95, 120)    | seat at the top of the head, between the horn roots                                                                                                               | 5                     | The fur tuft between the horns. Optional, but the hero shows it. Hat covers part of it.                                                                                                                                                   |
| `horn_near.png`     | 108 x 135   | root centre (54, 129)    | roots into the head at the near top-right                                                                                                                         | 3                     | Cream horn, root painted as plain horn surface that continues 18 px past the visible base, hidden under the fur.                                                                                                                          |
| `horn_far.png`      | derived     |                          |                                                                                                                                                                   |                       | Derived from `horn_near`, see 2.1.                                                                                                                                                                                                        |
| `ear_near.png`      | 114 x 87    | root centre (100, 60)    | roots into the head at the near side                                                                                                                              | 6                     | Ear flicks about the pivot (up to 14 degrees). Inner ear pink, fur edge. Root hidden under head fur by 12 px.                                                                                                                             |
| `ear_far.png`       | derived     |                          |                                                                                                                                                                   |                       | Derived from `ear_near`.                                                                                                                                                                                                                  |

Layering of the head group, back to front: far horn, far ear, `head_base`, forelock, near ear, near horn, mouth
overlay, eyes, brows, hat, feather. (Hat and feather are listed in 3.4.)

### 3.3 Face sets (swappable layers, drawn over the blank head)

The head is painted blank. Each face layer is a complete replacement for its region, painted in the same style.

**Eyes: always a matched pair in one image.** Canvas **108 x 72**, pivot = centre of the image (54, 36), centred on the midpoint
between the eyes. Left and right eye centres at x = 27 and x = 81 (so the pair spans 54 px between centres). Placed on the
head at the eye connection point (12, -79). Layer above `head_base`, below the brows.

| File                   | Expression                                     | Notes                                                                                            |
| ---------------------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `eyes_open.png`        | neutral open                                   | Pupils look slightly right (toward the target).                                                  |
| `eyes_focus.png`       | aiming, narrowed upper lids                    | Used for the whole draw.                                                                         |
| `eyes_wide.png`        | startled, big whites                           | Used on near misses.                                                                             |
| `eyes_happy.png`       | joyful squint with a visible lower lid         | Open smile eyes, not fully closed.                                                               |
| `eyes_sad.png`         | droopy upper lids, glossy                      | Disappointed.                                                                                    |
| `eyes_angry.png`       | lowered inner lids                             | Used for gritted teeth.                                                                          |
| `eyes_dizzy.png`       | spirals                                        | Pair of spiral pupils.                                                                           |
| `eyes_star.png`        | star pupils                                    | Celebration.                                                                                     |
| `eyes_closed.png`      | relaxed closed lids (a downward curve, lashes) | Blink and facepalm. Same canvas and spacing as the open eyes so a blink does not shift the face. |
| `eyes_happyclosed.png` | joyful closed arcs (an upward curve)           | Cheer.                                                                                           |

**Brows: one image per expression, matched pair.** Canvas **123 x 45**, pivot centre (61, 22), centred between the brows. Layer above the eyes, below the hat.

| File                | Expression               |
| ------------------- | ------------------------ |
| `brows_neutral.png` | relaxed, level           |
| `brows_focus.png`   | lowered, inner ends down |
| `brows_happy.png`   | raised and arched        |
| `brows_sad.png`     | inner ends raised        |
| `brows_smug.png`    | one raised, one level    |
| `brows_wide.png`    | high and arched          |
| `brows_angry.png`   | steep, inner ends low    |

**Mouth overlays: muzzle plus mouth plus nostrils plus the gold nose ring, painted as one piece.** Canvas **123 x 93**, pivot centre (61, 46). The
overlay **replaces** the muzzle: it includes the pink muzzle shape with its own contour, so the transition to the head fur
is painted into the overlay (a clean fur-to-muzzle edge, no hard crop). The nose ring is in the same position in every file. Layer above `head_base`.

`mouth_flat`, `mouth_press`, `mouth_smile`, `mouth_smirk`, `mouth_cheer` (open laughing), `mouth_grin`, `mouth_gritted`,
`mouth_o`, `mouth_frown`, `mouth_wobble` (trembling), `mouth_tongue`. Each `.png`. The muzzle silhouette and nose ring must be
**identical in all eleven** so swapping never makes the muzzle jump; only the mouth changes.

### 3.4 Hat and feather

| File          | Canvas    | Pivot                     | Connection                                                                                                                                                       | Layer | Notes                                                                                                                                            |
| ------------- | --------- | ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `hat.png`     | 231 x 150 | centre (115, 75)          | seat on the head at (-3, -199) from the neck; the hat sits on the head, **brim covers the top of the horns' roots on the near side**; the opening is not visible | 8     | Green felt hat in the hero's shape. No feather in this image. Painted as one object, the interior is not needed.                                 |
| `feather.png` | 183 x 159 | quill base **(159, 145)** | quill sits into the hat band at (-48, -209)                                                                                                                      | 9     | Red feather, curving up and back. It sways about the pivot (up to 12 degrees), so the quill end must be plain and the barbs must not be clipped. |

### 3.5 Body group. Pivot for the group is the neck join in character space; parts are placed as the manifest does.

| File            | Canvas                 | Pivot                                 | Connection points                                                                                                                                 | Layer | Notes                                                                                                                                                                                                                                                   |
| --------------- | ---------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `torso.png`     | 240 x 234              | top-centre of the collar **(120, 6)** | left (far) shoulder cap **(-84, +69)** and right (near) shoulder cap **(+84, +66)** from the pivot; hem attach (0, +174); neck opening at the top | 5     | Tunic, collar, cross strap, belt with gold buckle, belt pouch. **No arms, no sleeves, no cuffs**: the shoulder is painted as plain tunic that ends 6 px inside the silhouette, so the arm sprites (which carry their own cream sleeve) cover the joint. |
| `hem.png`       | 192 x 102              | top-centre (96, 6)                    | top edge hidden under the belt by 12 px                                                                                                           | 4     | The leaf-cut tunic skirt.                                                                                                                                                                                                                               |
| `leg_front.png` | 162 x 234              | hip top-centre **(81, 6)**            | hip hidden under the hem by 18 px; hooves flat on the baseline y = 228                                                                            | 3     | Fur leg with dark hoof. Straight, standing.                                                                                                                                                                                                             |
| `leg_back.png`  | derived (optional new) | (80, 6)                               | as above                                                                                                                                          | 2     | See 2.1. If new art: 160 x 231.                                                                                                                                                                                                                         |
| `tail.png`      | 258 x 174              | root (244, 18)                        | root hidden at the lower back at char (42, 186)                                                                                                   | 1     | Tail hangs down and curls left with a fur tuft. The swing is about the root, so the root end must be plain fur.                                                                                                                                         |
| `quiver.png`    | 153 x 240              | centre (76, 120)                      | rests on the upper back at char (30, 130), drawn **upright** (the rig tilts it -28 degrees)                                                       | 3     | Leather quiver with arrows, red fletching, strap end visible at the bottom. The strap that crosses the chest belongs to `torso.png`.                                                                                                                    |

Body proportions are fixed by the hero: the head (without hat) is about as wide as the torso, legs short and stout.
Do not make the body taller or leaner than the hero.

## 4. Batch V3-B: props and mechanical parts

### 4.1 Bow (guide: `docs/art-v3-guides/bow_guide.png`)

Both limbs face the same way: tips toward the **left** (the archer), the belly curving **right** (the target). The string is drawn in code and
attaches at each limb's notch.

| File                 | Canvas                 | Pivot                              | Connection                                                                | Layer | Notes                                                                                                                                                                                                                              |
| -------------------- | ---------------------- | ---------------------------------- | ------------------------------------------------------------------------- | ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bow_limb_upper.png` | 150 x 270              | joint **(117, 258)** (bottom edge) | string notch **(66, 42)**, which is 51 px left and 216 px above the joint | 1     | Glossy golden-brown wood, subtle grain, curled tip with a notch groove. The joint end is a **square cut** across the full width, painted as plain wood, with a 12 px overlap strip that the riser covers. No string painted on it. |
| `bow_limb_lower.png` | derived (optional new) | joint (117, 12)                    | notch (70, 216)                                                           | 2     | Vertical mirror of the upper limb. If new art: same canvas, joint at the **top** edge.                                                                                                                                             |
| `bow_riser.png`      | 60 x 111               | centre (30, 55)                    | covers both joints                                                        | 3     | Leather-wrapped grip with the bands as in the hero. **Painted only the visible front and sides**, with a slightly darker, recessed channel running the full height so the grip hand can sit in front of it. 33 u tall.             |

### 4.2 Hands that interact with the bow

Canvas sizes include the wrist cuff. Orientation: **fingers point right, wrist cuff on the left**, the forearm enters from the left edge. Pivot is the hand point (glove centre) that sits on the IK end.

| File                 | Canvas  | Pivot    | Layer            | Requirement                                                                                                                                                                                                                                                                                                                                                                                            |
| -------------------- | ------- | -------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `paw_grip_back.png`  | 90 x 72 | (50, 39) | below the riser  | The palm, back of the knuckles and thumb base **behind** the riser. Plain, mostly hidden.                                                                                                                                                                                                                                                                                                              |
| `paw_grip_front.png` | 90 x 72 | (50, 39) | above the riser  | The curled fingers and thumb wrapping **in front of** the riser. Between the front and back images the riser must show through a clear **transparent channel 14 px wide** along the vertical axis at x = 50. (Registered: both on the same canvas, so they can be superimposed.)                                                                                                                       |
| `paw_hook.png`       | 96 x 72 | (55, 38) | above the string | Draw hand with fingers curled to hook the string. **A vertical gap, 6 px wide and 18 px tall, completely transparent (alpha 0), cuts through the glove at x = 60, y = 30 to 48**, between the curled fingertips and the thumb pad. The string passes through this gap and must stay visible. The gap edges are painted as the inside of the curled fingers (contour and shading), not as a hard slice. |

All other paws (`open`, `flat`, `relaxed`, `point`, plain `fist`) stay as in V2.

### 4.3 Target and stand (guide: `docs/art-v3-guides/target_stand_guide.png`)

| File              | Canvas    | Pivot                                                                   | Layer                                                    | Requirement                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ----------------- | --------- | ----------------------------------------------------------------------- | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `board_face.png`  | 600 x 600 | centre (300, 300)                                                       | board                                                    | Front-facing, perfectly circular, **no stand, no shadow, no arrow**. Painted target on wooden disc. **Ring edges as fractions of the face radius: 0.20 gold, 0.40 red, 0.60 light blue, 0.80 navy, 1.00 ivory**, accuracy of the edges within 2 px. Face radius is **252 px**, outer wooden rim reaches **294 px**. A small gold cross (+) at the centre. The edges between colours are a thin dark contour with subtle dashed stitching on the blue ring as in the hero. Straight-on light: top-left key. |
| `board_stand.png` | 440 x 500 | attach point **(220, 30)** (the point directly behind the board centre) | stand, **behind** the board                              | **Front-on and mirror-symmetric about x = 220.** Two splayed wooden front legs with a short centre brace and a crossbar, light wood with dark contour. Feet on the baseline **y = 484**, leg tops hidden behind the board (they extend above the attach point by 60 px). The stand is 148 u (444 px) from the board centre to the ground.                                                                                                                                                                  |
| `arrow_hole.png`  | 72 x 72   | centre (36, 36)                                                         | on the board face, above the face, below the stuck arrow | Dark puncture 24 px wide with a few torn paper and splinter fibres around it, painted **flat on the board plane**, with a faint contact shadow. Transparent outside. The hole must read on both gold and navy.                                                                                                                                                                                                                                                                                             |

Rig impact: the board and stand become two layers (the stand under the board), and the board rim radius stays 98 u. The painted rings become the
exact ring mapping, which replaces the measured 0.22/0.40/0.58/0.79 edges. The alternative ring mappings remain selectable as display-only options.

## 5. Batch V3-C: environments (guide: `docs/art-v3-guides/env_layout_guide.png`)

Stage is 400 x 330 u. Every layer is **1200 x 990 px** (3 px/u), registered to the same canvas. Layers are
separate so the rig can add subtle depth and drift. Reference: the Day and Night panels in `spec_sheet.png` and the scenery in `hero.png`. The
mood is a sunny, friendly archery meadow with a big tree, a fence, distant hills and a castle.

### 5.1 Day (new art)

| File                 | Opaque?                                                     | Content                                                                                                                                          |
| -------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `env_day_sky.png`    | **opaque**                                                  | Sky gradient, sun glow, and nothing else. No clouds (they drift separately).                                                                     |
| `env_day_clouds.png` | transparent, **1800 x 330 px**, tiles seamlessly left-right | A band of painted clouds for horizontal drift. Keep to the top 330 px (the sky region).                                                          |
| `env_day_far.png`    | transparent                                                 | Distant hills and the castle. Content only in y = 400 to 700. Soft aerial perspective (cooler, lighter).                                         |
| `env_day_mid.png`    | transparent                                                 | The big tree (left, trunk beside the character zone), the fence, bushes, the lane. Everything standing behind the ground line.                   |
| `env_day_ground.png` | transparent                                                 | The grass plane, path, the flat **rock or mound** under the character, flowers. Foreground. Its upper edge meets the mid layer at about y = 640. |

Composition rules (from the guide):

- **Ground line: y = 894 px.** The character's feet and the stand's feet both rest here.
- **Character zone** x = 90 to 510, y = 300 to 900. Keep it calm: low contrast, soft shapes, no bright small detail, nothing lighter than the fur behind the head. The rock or mound is centred at x = 300, 270 px wide, with a flat top at y = 894.
- **Target zone** centre (876, 450), rim radius 294 px, stand down to y = 894. Behind the target keep the colours slightly desaturated so the board is the brightest thing.
- **Bird perch** at (876, 183): leave sky open.
- **Mobile crop:** only y = 24 to 990 are ever visible on phones.
- No text, no captions, no characters, no props that look interactive (no coins, gems, crates, enemies, signs). No second target.
- The painting must stand at a flat enough horizon that the target does not appear to float.

### 5.2 Night

Preferred route is a controlled grade of the day layers (2.1). Only if that does not pass review, request:
`env_night_sky.png` (opaque, moon, stars, deep blue), `env_night_far.png`, `env_night_mid.png`, `env_night_ground.png`, and optional `env_night_fireflies.png` (sparse, 1200 x 990). Every night layer must be **pixel-registered to its day layer**: same silhouettes, same positions, same horizon. Only the lighting changes: cool moonlight from top-left, warm glow from the castle windows, soft rim light on the tree and the fence.

## 6. Batch V3-D: facial reaction effects

Transparent, painted in the same style. Pivot is the image centre unless noted. The anchor points listed are from the manifest markers (relative to the neck at (240, 330) on the 480 x 400 head canvas).

| File                                      | Canvas                           | Anchor on the head canvas | Description                                                                                                                                            |
| ----------------------------------------- | -------------------------------- | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `fx_sweat_drop.png`                       | 72 x 96                          | (210, 174)                | One blue teardrop with highlight. Pivot top-centre.                                                                                                    |
| `fx_sweat_splash.png`                     | 108 x 84                         | (210, 174)                | Three small flying drops.                                                                                                                              |
| `fx_tear.png`                             | 54 x 78                          | (264, 276)                | A single tear, glossy.                                                                                                                                 |
| `fx_anger.png`                            | 96 x 96                          | (300, 174)                | The red vein/cross anger mark.                                                                                                                         |
| `fx_sparkle.png`                          | 96 x 96                          | (228, 174)                | Four-point gold sparkle with soft glow (I derive sizes and rotations).                                                                                 |
| `fx_stars_back.png`, `fx_stars_front.png` | 240 x 60 each, same registration | above the head (240, 110) | The dizzy ring of three gold stars split into the half that passes **behind** the head and the half in front. Superimposed they form a closed ellipse. |
| `fx_exclaim_burst.png`                    | 180 x 120                        | above the head (240, 80)  | Three yellow radiating lines from the hero's cheer.                                                                                                    |
| `fx_question.png`                         | 72 x 108                         | (330, 120)                | A blue question mark, for hesitation.                                                                                                                  |
| `fx_speed_lines.png`                      | 96 x 72                          | (390, 280)                | Three short red slash lines for miss or frustration.                                                                                                   |

## 7. Acceptance checklist (applied to every batch)

1. Scale is exactly 3 px/u (or exactly 6). No soft, upscaled-looking parts.
2. Contour weight, texture and lighting are indistinguishable from the hero when the part is placed in the assembly.
3. Every part that meets another overlaps by the stated amount and the overlap is plain continuation.
4. No halo, matte fringe, paper colour, baked shadow or caption.
5. Pairs (eyes, brows) are symmetric in spacing across the whole set; the muzzle and nose ring are identical in every mouth.
6. Transparent regions that the spec calls for (hook gap, grip channel) are alpha 0.
7. Files and canvases match the names and sizes in this document.

Each batch is integrated into a new set (`bully3`) alongside `bully` and `bully2`, which stay as comparison checkpoints.

## 8. Not changed by V3

Production scoring, share-card thresholds and `src/` are untouched. The ring mappings (proposed, current game,
prototype, painted) remain display-only options in the preview. Code-drawn elements (bow string, arrow trail,
particles, accuracy ring, dimension line, character shadow, confetti) stay in code.
