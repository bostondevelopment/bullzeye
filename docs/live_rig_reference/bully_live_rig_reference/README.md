# Bully — live rig artist reference

This is the **actual production character**, exported from the running rig. Nothing in it was
redrawn, recoloured, mirrored, flattened or re-rendered by hand. Use it, and not the earlier
concept kit or any older screenshot, as the reference for new head and face art.

## What is here

```
art/                  Original master files, byte-for-byte copies at their repo paths.
assembled/            The live rig photographed: real layer order, real transforms, real idle pose.
screenshots/          The baseline game, day and night, desktop and phone.
geometry/
  rig.json            The production rig data, unchanged.
  rig_geometry.md     Coordinate system, layer order, pivots, anchors, masks, measured head figures.
  panel_boxes.json    Every rig marker's exact pixel position inside each assembled render.
gaps/
  artist_gap_list.md  What to draw, in priority order, with canvases and tolerances.
usage/
  how_the_new_art_is_used.md
                      What the game does with each asset: the motion it joins, how long it is
                      on screen, its real on-screen size, and the checks it must pass.
palette/
  palette.md          Dominant colours sampled from the live masters, with hex values.
  palette_from_live_masters.png
                      The same as swatches.
  head_readability_strip.png
                      The live head at the four sizes it is actually drawn at.
export_manifest.json  Every file with its size, SHA-256, dimensions and alpha.
```

## Read these first

1. `gaps/artist_gap_list.md` — what is actually wanted.
2. `usage/how_the_new_art_is_used.md` — how it will be animated, and why the spec is the way it
   is. It also asks for one extra file per head, a guides PNG, which is worth reading before you
   start rather than after.
3. `geometry/rig_geometry.md` — the numbers a replacement has to hit.
4. `assembled/idle_head_open.png` — the head to match, at native density on a transparent canvas.
5. `palette/head_readability_strip.png` — the size this really gets seen at.

## How the assembled renders were made

They are screenshots of the production `buildRig()` posed by the production `createPoser().idle()`,
with whole layers hidden so one part of him can be photographed alone. The same code draws the game.
They are **not** composites assembled by hand, and they are not upscaled screenshots of the game.

Density is **5 physical pixels per stage unit**. That is exactly native for the parts drawn at the
rig's 0.35 scale — head, hat, both horns, feather, both legs, tail — which are the pieces new art
has to match. The hem, torso and quiver are denser masters and come out slightly downsampled. The
eye and brow overlays are *less* dense (3.36 px/unit) and are therefore upsampled about 1.5× in the
composites, so they look softer there than they really are: **judge overlay sharpness from the
originals in `art/`, never from `assembled/`.** Exact figures are in the manifest.

The three head panels — open, blink, look-toward-viewer — share one canvas and one origin, so they
can be flipped between without anything shifting.

Night is a flat translucent wash laid over the same art, so it tells an artist nothing the day
renders do not. It is shown in `screenshots/` and not duplicated in `assembled/`.

## Known gaps in the live rig itself

Found while preparing this export, and worth knowing before drawing:

* **The ear cannot move.** It is painted into `head.webp`. The rig has an `ear` marker, a
  `head/ear` group path and a live `pose.rot.ear` channel that the idle animates — but no part
  belongs to that group, so the channel moves nothing.
* **There is no far ear** anywhere in the art.
* **There is only one brow**, `face_brow_sad`. There is no neutral or raised brow.
* **Every eye sprite holds both eyes**, with the far eye foreshortened to 0.60 of the near one.
  Looking around is done by sliding that whole sprite, not by moving pupils within it.

## Provenance

`export_manifest.json` records the source commit and the SHA-256 of every file. The working tree at
export time carried unrelated uncommitted work (a laurel countdown and an in-progress bird); the
manifest records, per file, whether that particular art file was clean at the commit. Nothing in
`art/` was modified by this export — the bytes are copies.
