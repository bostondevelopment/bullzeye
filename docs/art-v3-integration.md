# V3 artwork integration report (`bully3`)

> **Corrections (found during the V4 work).** (1) The V2 bow limbs are 1.47 px/u, not 3.4 as stated in the table below. (2) `rig.js` ignored the
> arrow hole's scale, so the V3 hole drew about 59 u wide instead of 8; fixed. (3) Referenced WebP weight is 196 KB for V2 and 377 KB for V3.
> (4) The rig-update numbers were taken on a busy machine; interleaved runs give 4.7 ms (V2) and 5.1 ms (V3) median.
> (5) The torso's sleeve removal left pinholes and a see-through gap beside the arm; `bully4` recuts it.

Preview: `concepts/rig/rig-preview.html?set=bully3`. Four-way comparison: `concepts/rig/compare.html` (Concept A, V1, V2, V3).
Nothing here touches production scoring, share-card thresholds or `src/`. The ring mappings (proposed, current, prototype, art) are still selectable; a new **Ring bands** overlay draws the active mapping's band edges (magenta) over the painted ring edges (cyan).

Reproduce: `extract3.py` (masters in `art-src/bully3/`) then `build_bully3.py` (overlays accepted parts on `art/bully2`; calibration in `art-src/bully3/calibration.json`, hash guard as for the other sets).

## Assets

| V3 candidate                                                             | Decision                 | Reason                                                                                                                                                                                                                                                    |
| ------------------------------------------------------------------------ | ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| torso                                                                    | **Replaced**             | About 6 px/u against V1's 1.75, same vest, belt, pouch. Its cream sleeves are erased in the build (colour test inside a sleeve band) so they do not duplicate the V2 arm sleeves. Pivot at the collar centre.                                             |
| hem, leg_front                                                           | **Replaced**             | Clear gain in detail. `leg_back` is derived from `leg_front` (multiply 0.86, saturation 0.95), as the V3 spec allows. Front-facing hooves read acceptably under the vest.                                                                                 |
| tail, quiver, feather                                                    | **Replaced**             | Higher detail, identity unchanged. Hero feather and quiver shape preserved.                                                                                                                                                                               |
| bow_riser                                                                | **Replaced**             | About 3 px/u against 1.5. Pivot and size calibrated to the V2 limbs.                                                                                                                                                                                      |
| arrow_hole                                                               | **Added** (role `hole`)  | Matted from the hazy crop, rendered 8 u wide. Replaces the code-drawn ellipse when present; the fallback stays for other sets.                                                                                                                            |
| fx: sweat drop, splash, tear, anger, sparkle, exclaim burst, dizzy stars | **Added** as face extras | Driven per tier by `bully-pose.js` (`p.fx`): bull gets burst and sparkle, inner a sparkle, outer a sweat drop, edge a sweat drop, miss a tear and dizzy stars. Anger and splash are built but not triggered yet. Speed lines (a soft pink haze) rejected. |
| head_base                                                                | **Rejected**             | Front-facing, symmetric, horns and ears baked in. The rig, the hero and V3's own assembled references are three-quarter right-facing. Using it would change identity.                                                                                     |
| eyes, brows, mouths                                                      | **Rejected**             | Frontal, about 2 px/u, unregistered, baked haze and label fragments. V1 face (and V2 closed eyes) stay.                                                                                                                                                   |
| hat                                                                      | **Rejected**             | Gold trim differs from the hero's brown band; identity change.                                                                                                                                                                                            |
| horn, ear, forelock                                                      | **Unused**               | Cannot be used while the head is V1 with horns and ears baked in.                                                                                                                                                                                         |
| bow_limb_upper, bow_limb_lower                                           | **Rejected**             | About 2 px/u, and the two limbs are different curves, so the mirror derivation does not hold. V2 limbs stay (about 3.4 px/u).                                                                                                                             |
| paw_hook, paw_grip_reference                                             | **Rejected**             | No string gap in the hook; baked text on the grip. V2 paws stay.                                                                                                                                                                                          |
| board_face, board_stand                                                  | **Rejected**             | Cropped, stand legs attached to the face, stand is loose pieces. Painted V1 board stays; ring edges verified with the Ring bands overlay (cyan matches the art-mode mapping).                                                                             |
| env day/night crops                                                      | **Rejected**             | 130×100 thumbnails, not registered layers. They were not upscaled. V1 painted day and night scenes stay (the painted night is better than any grade of the day).                                                                                          |

## Measurements (120 Hz pane, tier `strong`, V2 baseline from `art-v2-integration.md`)

|                                   | V2                            | V3                            |
| --------------------------------- | ----------------------------- | ----------------------------- |
| WebP weight (whole set dir)       | about 235 KB (348 KB on disk) | about 422 KB (556 KB on disk) |
| Images / SVG nodes                | 65 / 197                      | 73 / 229                      |
| Frame interval median / p95 / max | 8.3 / 8.6-9.1 / 9.4 ms        | 8.3 / 9.1 / 9.4 ms            |
| Frames over 20 ms                 | 0                             | 0                             |
| Load event                        | 79 ms                         | 65 ms                         |
| Rig update per frame (`seek`)     | 5.3 / 11.3 ms (baseline run)  | 9-10 / 13-18 ms               |
| JS heap                           | 7.7 MB                        | 25.7 MB (different session)   |

The rig update numbers are noisy: re-running V2 in the same busy session gave 12.3 / 26.9 ms against V3's 9.3 / 13.2 ms, so I would not read a V3 regression out of them, but a clean re-baseline on both sets is still advisable. Frame pacing is unchanged and no frame exceeded 20 ms. Weight rose by about 190 KB, mostly the torso, quiver, legs and tail (each 5 to 10 times its V2 size); at this size the torso could drop to quality 80 for about 30 KB, not done yet.

## QA done

Tiers bull, inner, strong, outer, edge, miss; draw and release frames (strong at 700 ms); cheer (bull) and miss with dizzy stars; `dir=down`; dark theme; 375 px mobile; four-way compare page. No console errors. Checked for sleeve, horn and ear duplication (none), joint seams at shoulder and hip (none visible), string attachment and bow alignment (unchanged from V2).

Known visual notes: the V3 torso's sharpness is now ahead of the V1 head, so the head is the softest part of the character; leg hooves are front-facing under a three-quarter body (reads fine at runtime size).

## Remaining artwork required

1. Three-quarter right-facing blank head, about 3 px/u (about 1400×1100 px for the full head), separate horns and ears, matching the hero. This is the biggest remaining gap.
2. Registered three-quarter eye, brow and mouth overlays at the same scale, clean alpha, no haze, no label text.
3. Hat in the hero's brown-band style at 3 px/u.
4. Hook paw with a transparent string gap, and grip paw as separate back and front layers.
5. Bow limbs at 3 px/u, upper and lower from the same curve (or one limb for mirroring).
6. Target face (front-facing, no stand) and a separate symmetric stand.
7. Day and night environment layers at 1200×990 (far, mid, ground, foreground), registered, with clear character and target zones.
8. Effects at 3 px/u without baked haze (the supplied ones are about 1.8 px/u), and a dizzy-stars ring split into back and front.

## Production readiness

Not ready. The body is now at a quality level that matches the V2 arms, but the head, face and hat still come from V1 at about half the sharpness, and the environment is unchanged. Recommended: review the animated result, then commission items 1 to 3 above; items 4 to 8 are polish. The V3 body parts and effects can be kept as they are.
