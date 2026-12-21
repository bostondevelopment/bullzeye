# Art pipeline: source, generated, calibration

Three kinds of file, kept apart so a rebuild never loses hand work.

| Kind | Where | Who writes it | Committed | Safe to delete and rebuild? |
| --- | --- | --- | --- | --- |
| **Source art** | `docs/bullzeye_art_kit/` and each later batch (`docs/art-batches/<name>/`) | The artist or image generator. Read-only for the scripts. | Yes | No. This is the only copy of the artwork. |
| **Generated** | `art-src/<set>/*.png` (transparent masters), `art/<set>/*.webp`, `art/<set>/manifest.generated.json` | `scripts/artkit/extract.py`, `scripts/artkit/build_bully.py` | Yes, so the game runs without Python | Yes. Rerunning the scripts recreates them. |
| **Calibration** | `art-src/<set>/calibration.json` | You, through the pivot tool (**Download calibration.json**) | Yes | **No.** Hand work: pivots, positions, scale, rotation, layer order, markers, bones, bow geometry, layout. |
| **Runtime manifest** | `art/<set>/manifest.json` | The build: `manifest.generated.json` + `calibration.json` | Yes | Yes. It is the merge, never edited directly. |

`.manifest.sha256` next to the manifest records what the build wrote.

## Art sets

| Set | Source | Notes |
| --- | --- | --- |
| `placeholder` | `art-src/placeholder/*.svg` | Original flat parts. Kept for comparison. |
| `bully` | kit V1 (`docs/bullzeye_art_kit/`) | Approved art, bent arm cut at the elbow. |
| `bully2` | kit V1 plus kit V2 (`docs/bullzeye_art_kit_v2/`) | Straight arms, new paws, arrow, closed eyes, bird flaps. Falls back to the V1 masters for anything it does not replace. |

| `bully3` | `bully2` plus kit V3 (`docs/bullzeye_art_kit_v3/`) | V3 torso (sleeves erased), hem, legs, tail, quiver, feather, riser, arrow-hole decal and reaction effects. V3 head, face, hat, paws, board and environment are rejected, see `docs/art-v3-integration.md`. |
| `bully4` | `bully3` plus kit V4 (`docs/bullzeye_art_kit_v4/`) and the hero | Three-quarter head, face, hat, horns, feather, stand and effects from the V4 sheets; bow limbs from the hero; target face generated from `board.ringEdges`; V3 torso recut. See `docs/art-v4-integration.md`. |
| `bully5` | `bully4` plus kit V5 (`docs/bullzeye_art_kit_v5/`) | Full-resolution day scene and a night regrade of it, stand on the guide ground line, contact shadows, foreground boulder cut-out. See `docs/art-v5-integration.md`. |

`concepts/rig/compare.html` shows Concept A and the four sets side by side with shared tier, time, dark and Play all controls.
`concepts/rig/qa-sheet.html?set=bully4&frames=bull:1600,miss:2000&cols=3` renders still frames as a contact sheet (any `rig-preview` parameter passes through; `w=375` for mobile).

## Build safety

All build scripts go through `scripts/artkit/artset.py`: the hand-edit guard runs before the first write, files are written to a staging folder,
and the finished set replaces the live one by rename. A failed or refused build leaves the live set exactly as it was. Because the folder is
replaced, files no manifest refers to are not carried over.

## Optional reaction targets

`manifest.poses[tier] = { bow, bowRot, draw, eye }` moves the reaction targets for a set whose head or arms have other proportions (`retarget()` in
`bully-pose.js`). Sets without it behave as before.

## Rebuild

```bash
python3 -I scripts/artkit/extract.py       # source crops -> masters (only when source art changes)
python3 -I scripts/artkit/build_bully.py   # masters + calibration.json -> WebP + manifest
python3 -I scripts/artkit/extract2.py      # V2 kit -> art-src/bully2 masters
python3 -I scripts/artkit/build_bully.py --v2   # bully2 set (its own calibration.json and manifest guard)
python3 -I scripts/artkit/extract3.py      # V3 kit -> art-src/bully3 masters
python3 -I scripts/artkit/build_bully3.py  # bully3 set = bully2 + accepted V3 parts (--only=a,b / --skip=a,b to toggle parts)
python3 -I scripts/artkit/extract4.py      # V4 sheets and hero -> art-src/bully4 masters
python3 -I scripts/artkit/build_bully4.py  # bully4 set = bully3 + V4 parts
python3 -I scripts/artkit/build_bully5.py  # bully5 set = bully4 + V5 scenery
```

Needs Python 3 with Pillow, NumPy and SciPy.

## Calibrating without losing work

1. Open `pivot-tool.html?set=bully`, adjust.
2. Click **Download calibration.json**. It contains only values that differ from `manifest.generated.json` (arrays are replaced whole, objects merge key by key).
3. Save it as `concepts/rig/art-src/bully/calibration.json` (merge by hand if one exists: later keys win) and run `build_bully.py`.

Safety nets:
- The build refuses to run if `manifest.json` was edited after the last build (hash check), and says how to keep the edit. `--force` discards it on purpose.
- Autosave in the tool is per browser (`localStorage`), a scratch copy only. Use `Load autosave` and `manifest=local` in the preview to try edits.
- The build warns if `calibration.json` names a part that no longer exists.
- When a new batch changes a part's image, its old calibration still applies. Recheck that part in the tool.

## Mobile and layout

`manifest.layout` holds the composition per screen size, independent of the art:

```json
"layout": {
  "desktop": { "charScale": 1,    "view": [0, 0, 400, 330] },
  "mobile":  { "breakpoint": 560, "charScale": 1.15, "view": [0, 8, 400, 322] }
}
```

- `charScale` enlarges only the character, its bow and arrow, about a point between its feet. Board, scenery and bird keep their size, and the arrow flight and bow geometry rescale with it.
- `view` is the stage window (x, y, width, height of the 400 x 330 stage).
- Override from the address bar: `?charScale=1.3&view=0,10,400,320`. Change them permanently in `calibration.json` under `layout`.
- Crossing the breakpoint reloads the page in the preview.

## What not to touch

Production scoring, share thresholds and `src/` are unchanged by all of this. The ring mappings (`Proposed`, `Current game`, `Prototype`, and the set's painted rings) are display-only options in the preview.

## Added with `bully5`

- `parts.*.theme` (`day` or `night`): the image is fetched only when that theme is in use. `rig.setTheme()` loads the other and resolves when it is decoded.
- `nightWash` (`color`, `opacity`): a flat tint over the stage at night, below the effects.
- `shadow` (`color`, `strength`, `ry`, `widen`): a soft contact shadow under the character. Sets without it keep the flat ellipse.
- `ringMode`: the preview's default arrow placement. Modes live in `ring-modes.js`; `rings.html` compares them.
