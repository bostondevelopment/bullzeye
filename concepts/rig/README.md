# Image-driven Bully rig

A separate implementation of the results reveal that draws Bully, the bow, the arrow and the target from image files instead of vector shapes. The animation (timing, inverse kinematics, bow flex, recoil, arrow flight, reactions, celebrations) is the same engine as the vector concepts. Nothing in `src/` or the scoring code is touched.

Run `npm run dev`, then open:

- `/concepts/rig/rig-preview.html` the working preview
- `/concepts/rig/pivot-tool.html` the calibration tool
- `/concepts/a-mascot.html` the original vector version, for comparison

Diagram of parts, joints and layers: [rig-diagram.svg](rig-diagram.svg). Full art requirements: [../../docs/art-spec.md](../../docs/art-spec.md).

## Files

| File | Job |
| --- | --- |
| `art/<set>/manifest.json` | Every part: image file, pivot, position, scale, rotation, layer order, markers, bone lengths, bow geometry. |
| `art/<set>/*.png` or `*.webp` | The images. |
| `rig.js` | Loads a set, builds the SVG layers, applies a pose each frame. Knows nothing about the game. |
| `bully-pose.js` | Turns the harness timeline into poses (Concept A's reaction logic). |
| `rig-preview.html` | Page with ring modes, overlays and a skeleton view. |
| `pivot-tool.html` | Edits the manifest visually. |
| `../../scripts/make-rig-placeholders.mjs` | Regenerates the placeholder set (`node scripts/make-rig-placeholders.mjs`). |

## Replacing the placeholder art

1. Copy `art/placeholder/` to `art/<yourset>/`.
2. Overwrite images with yours, **keeping the file names** (`head.png`, `arm_draw_upper.png`, and so on). PNG and WebP both work. If you use WebP, edit the `file` field in the manifest (the tool's download keeps the names you give; or search and replace `.png` with `.webp`).
3. Open `pivot-tool.html?set=<yourset>`. Parts with a missing image are listed in red and under Check.
4. For each part: confirm the **pivot** (click the zoomed image), **position**, scale. Use the `sweep` pose to check rotation about every joint, and `Ghost others` to see one part alone.
5. Fix joints under Markers (neck, shoulders, tail, ear, feather, eye, brow, mouth) and bones and bow. Parts that are anchored to a marker move with it.
6. Set the arm `Contour` value to your outline width in units (3 px = 1 u). Use 0 for no outline.
7. Edits autosave to this browser. Click **Download manifest.json** and save it as `art/<yourset>/manifest.json` to keep them.
8. Open `rig-preview.html?set=<yourset>` (add `&manifest=local` to preview unsaved autosaved edits).

The image size can differ from the placeholder. The rig scales by the manifest `unit` (3 px per u) and the pivot, not by file dimensions, so a larger or smaller drawing needs the pivot re-picked and perhaps `scale` set.

## Preview controls

URL parameters: `?tier=bull|inner|strong|outer|edge|miss`, `t=<ms>` freeze at a time, `theme=dark`, `dir=down` (guess too high or low), `ring=proposed|current|prototype`, `set=<name>`, `manifest=local`.

Arrow placement modes are display only:

- **Proposed** places the arrow by accuracy band: 100 centre, 90 gold edge, 75 red edge, 50 blue edge, 25 outer edge, below 25 off the face.
- **Current game** reproduces the existing mapping (dashed rings show the old ring edges), including the 6x-off-still-on-board behaviour.
- **Prototype** is the harness's earlier table.

Production scoring, share-card thresholds and `src/` are unchanged.

## Staged generation order

1. Hero concepts and a chosen direction (outside this repo).
2. Reference sheet: assembled neutral pose, faces, colours.
3. Small first batch of parts: `head`, `torso`, `arm_draw_upper`, `arm_draw_fore`, `paw_grip`, `bow_limb_upper`, `bow_limb_lower`, `bow_riser`, `arrow_flight`. Drop them over the placeholders (mixed art is fine, part by part), run `sweep`, and check seams and pivots.
4. Refine, then the faces, other paws, board, environment.

Transparent backgrounds: ask the generator for a transparent PNG. If it only gives a flat background, remove it with a matting tool before the pivot step. Check dark-halo fringes against the night environment (preview with `theme=dark`).

## Approved-artwork set (`bully`)

`?set=bully` loads the set built from `docs/bullzeye_art_kit/`. It is rebuilt with:

```bash
python3 -I scripts/artkit/extract.py       # crops -> transparent PNG masters in art-src/bully/
python3 -I scripts/artkit/build_bully.py   # masters -> WebP + manifest.json in art/bully/
```

Needs Python with Pillow, NumPy and SciPy. `build_bully.py` holds first-guess calibration only. Tune in the pivot tool (`pivot-tool.html?set=bully`), click **Download calibration.json** and save it to `art-src/bully/`. Rebuilds merge it back in and refuse to overwrite a hand-edited manifest. See [ART-PIPELINE.md](ART-PIPELINE.md) for what is source, generated and calibration data, and for the mobile `layout` settings.

What is still missing or too small for this set is in [../../docs/art-requests.md](../../docs/art-requests.md), in batches.

The preview shows `Painted rings of this art set` by default for this set. Scoring is not touched.

