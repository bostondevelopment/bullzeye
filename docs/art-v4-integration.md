# V4 artwork integration report (`bully4`)

- Preview: `concepts/rig/rig-preview.html?set=bully4`
- Comparison of Concept A, V1, V2, V3 and V4: `concepts/rig/compare.html` (shared tier, time, dark and Play all)
- Contact sheet for QA: `concepts/rig/qa-sheet.html?set=bully4`

Production scoring, share-card thresholds and `src/` are unchanged. All four ring mappings stay selectable.

## Replaced

| Part                | Source                               | Density (px/u)                       | Notes                                                                                                                                                                                                                                                |
| ------------------- | ------------------------------------ | ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Head                | V4 sheet, 868 px wide                | 8.8 native, 5 shipped (was 1.75)     | Ear, forelock, muzzle and nose ring stay baked in, so the separate V4 ear and forelock are not used. Hair under the hat is clipped. The painted mouth line is lifted as its own overlay and the skin healed, so mouths swap without a second muzzle. |
| Eyes                | V4 kit sheet, not the crops          | 3.4 (was 2.2)                        | Placed one by one with the far eye narrowed. Brows are part of each eye image. Closed eyes use only the lash arc over the head's own fur; the lash flourish is removed because the hero has none.                                                    |
| Mouths              | V4 kit sheet, mouth shape only       | 2.5 to 3.0; neutral line 5 (was 2.1) | Smile, grin, laugh, o, grit, frown, wail.                                                                                                                                                                                                            |
| Hat, feather        | V4 sheet                             | 5 (were 1.75 and 5.4)                | Brown band. Separated from each other so the feather still sways. Hat green matched to the vest.                                                                                                                                                     |
| Horns               | V4 sheet                             | 5 (was 1.75)                         | The far horn is the near one mirrored and darkened.                                                                                                                                                                                                  |
| Bow limbs           | **Approved hero**                    | 3.35 (was 1.47)                      | Denser than any kit's bow. Tilt and draw are removed so the rig's own flex applies; notches recomputed.                                                                                                                                              |
| Bow riser           | V3, retoned                          | 2.9                                  | Matched to the hero wood.                                                                                                                                                                                                                            |
| Target face         | **Generated** from `board.ringEdges` | 4 (was 0.93)                         | Every kit's target is about 1 px/u. Colours sampled from the V1 board. Paint and mapping cannot disagree.                                                                                                                                            |
| Stand               | V4 legs and crossbar                 | 1.7 (was 0.93)                       | Independent symmetric parts, plus a soft ground shadow.                                                                                                                                                                                              |
| Torso               | V3, recut                            | 5.7                                  | Fixes pinholes and the gap beside the arm.                                                                                                                                                                                                           |
| Arrow hole, effects | V4 kit sheet                         | 3 to 8                               | Cleaner and larger than V3.                                                                                                                                                                                                                          |

## Retained

V2 arms, paws, arrow and bird; V3 hem, legs, tail and quiver; V1 day and night scenes.

## Rejected V4 candidates

| Candidate                                                        | Reason                                                                            |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Individual eye, brow and mouth crops                             | Holes, cut edges, two sets at different sizes. The source sheet was used instead. |
| Separate ear, forelock, small hat, small feather, head_reference | Would duplicate baked features, or are lower resolution than the large sheet.     |
| `board_face`                                                     | 195 px across, about 1 px/u, no gain.                                             |
| `bow_full_reference`, `bow_riser`                                | About 1.4 px/u, one piece, golden wood that does not match the hero.              |
| `paw_hook`, `paw_grip_reference`                                 | A stick and a riser are painted into them. V2 paws stay.                          |
| Environment day and night                                        | Thumbnails 100 to 217 px wide. Not enlarged.                                      |

## Rig changes

- `placeHole()` now applies the part's scale and rotation (bug in V3).
- `manifest.poses` lets a set move its reaction targets. V4's muzzle is longer, and with the old targets the bow arm covered the smile.
- Build guard and staging, see `concepts/rig/ART-PIPELINE.md`.

## Performance

Visible pane, 120 Hz, sets interleaved (3 rounds of 120 updates for `strong`; 2 live runs of 276 frames for `bull`).

|                              | V2           | V3           | V4           |
| ---------------------------- | ------------ | ------------ | ------------ |
| Referenced WebP              | 196 KB       | 377 KB       | 469 KB       |
| Images / stage SVG nodes     | 65 / 202     | 73 / 215     | 72 / 213     |
| Rig update, median of rounds | 4.7 ms       | 5.1 ms       | 5.0 ms       |
| Rig update, p95              | 8.9 ms       | 10.5 ms      | 10.4 ms      |
| Frame interval median / max  | 8.3 / 9.4 ms | 8.3 / 9.4 ms | 8.3 / 9.4 ms |
| Frames over 20 ms            | 0            | 0            | 0            |
| Load event (local)           | 44 to 47 ms  | 54 to 58 ms  | 39 to 62 ms  |

This is one fast desktop. No phone has been measured.

## QA

All six tiers; draw, release, flight and impact frames; six sweep phases; cheer, droop and facepalm presets; desktop and 375 px; day and night; high and low
misses. No console errors. Impacts sit on the generated rings (Ring bands overlay). Mobile was checked as 375 px frames, not on a device.

## Remaining

**Before production**

1. Scenery. The scenes are 0.53 px/u against 3 to 5 for everything in front of them. It mostly reads as depth of field, but the ground under the hooves and
   stand should be sharp. Needs day and night at 1200x990, registered, per `docs/art-requests-v3.md`. This is the only artwork item in this group.
2. Decision: which ring mapping ships. The painted rings match the `art` mapping, not current production placement.
3. Moving the rig into `src/`, and a check on a real mid-range phone.

**Optional refinements**

- Mouths at 3 px/u or more, painted in three-quarter view (they are front-view shapes, slightly narrowed).
- Stand and bird at 3 px/u.
- A hook paw with a real string gap, and a grip in back and front layers.
- Character shading for the night scene.
- An ear on its own layer, if ear movement is wanted.

## Visual readiness

The character, bow, target and effects are ready for production review. The scene as a whole is not final until the scenery is replaced.
