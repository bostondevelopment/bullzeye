# Art pipeline: source, generated, calibration

Three kinds of file, kept apart so a rebuild never loses hand work.

| Kind | Where | Who writes it | Committed | Safe to delete and rebuild? |
| --- | --- | --- | --- | --- |
| **Source art** | `docs/bullzeye_art_kit/` and each later batch (`docs/art-batches/<name>/`) | The artist or image generator. Read-only for the scripts. | Yes | No. This is the only copy of the artwork. |
| **Generated** | `art-src/<set>/*.png` (transparent masters), `art/<set>/*.webp`, `art/<set>/manifest.generated.json` | `scripts/artkit/extract.py`, `scripts/artkit/build_bully.py` | Yes, so the game runs without Python | Yes. Rerunning the scripts recreates them. |
| **Calibration** | `art-src/<set>/calibration.json` | You, through the pivot tool (**Download calibration.json**) | Yes | **No.** Hand work: pivots, positions, scale, rotation, layer order, markers, bones, bow geometry, layout. |
| **Runtime manifest** | `art/<set>/manifest.json` | The build: `manifest.generated.json` + `calibration.json` | Yes | Yes. It is the merge, never edited directly. |

`.manifest.sha256` next to the manifest records what the build wrote.

## Rebuild

```bash
python3 -I scripts/artkit/extract.py       # source crops -> masters (only when source art changes)
python3 -I scripts/artkit/build_bully.py   # masters + calibration.json -> WebP + manifest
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
