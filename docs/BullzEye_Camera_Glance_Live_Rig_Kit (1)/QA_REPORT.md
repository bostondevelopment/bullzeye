# Artwork QA — camera glance

## What was checked offline

The blank heads were generated as edits conditioned on the actual live assembled render and bare master. They were registered to a 618 × 708 canvas using the original live neck anchor, visible green-brim span and silhouette extents. The artist-selected lower fur tip was aligned as a registration proxy; both bottom tips are approximately x338 and their solid extents end at y673, versus live y674. The exact neck anchor is specified as (338.27, 616.23) on both new canvases; this is not proof of the in-game swap tolerance.

The transparent face parts were painted against the actual live eye/brow/mouth masters, separated, trimmed, independently placed in the native runtime canvases and visually composited. In particular the centred eyes are not a mirrored copy of the original off-axis pair. The intermediate eyes use 80% horizontal far-eye foreshortening derived from the frontal pair, rather than the original 60%. Half and closed states are aligned to their corresponding open eyes. The neutral/expectant eyebrows are separated; expectant uses a subtly asymmetric lift rather than the existing sad brow. The open and half-eye fringe was cleaned only from low-alpha red/magenta edge pixels.

| Measurement (alpha threshold >128) | live assembly | 25° | front |
|---|---:|---:|---:|
| Canvas | 618×708 | 618×708 | 618×708 |
| Visible green hat span, px | 348 | 347 | 348 |
| Solid total bbox (exclusive right/bottom) | (26,17,587,674) | (28,17,579,673) | (22,17,601,673) |
| Visible head below green brim, approx. px | ~491 | 478 | 527 |

Green hat spans are color-mask measurements, not full hidden brim widths (the horns occlude it); the mask is opaque alpha >128, G>1.15R, G>1.25B, R<150, G>25. The live bare-head master has 492px solid width and its underlying hat is 398px wide, ratio ~1.24. The full frontal head below-brim silhouette (including two visible ears) is about 527px, 7% wider than the bare live master; against a nominal 398px hat it is ~1.32. This is a **disclosed departure** from the strict 1.24 target; new frontal hat/fur are not separately isolated, so an exact hidden-hat ratio cannot be proved from these assemblies. The front silhouette is visually plausible with the second ear exposed, but Claude must judge whether this is acceptable during a real registered swap. Do not stretch the entire image further simply to force a ratio that is not geometrically equivalent. If the wider ears or head mass pop on screen, keep the current pupil glance rather than shipping a mismatched character.

The hat crown rises about 11–16 px relative to baseline; the lower visible green brim rises about 19–26 px. The fur and muzzle turn with the hat, so the eye markers move accordingly. The feather is baked into the alternate assemblies during the 1.5s glance; its separately driven motion returns on the live head. Assess this locally, not by assuming it is indistinguishable.

## Ear split

The near ear is cut from the actual shipped bare head master, with a soft overlapping root. The earless base uses a new local fur patch blended onto the original; outside the patch, all fully opaque pixels at x≥220 are pixel-identical to the supplied source. The reconstructed flat ear at its zero rotation was visually compared with the baseline in `qa/ear_split_comparison.png`. The root is proposed at native (160,202), rather than the existing placeholder. Movement and fur-edge coverage at ±12° still require in-game review. The separately painted far ear is optional; both alternate head assemblies already have their ears baked.

## QA artifacts

- `qa/head_turn_comparison.png`: registered live 3/4, intermediate and front.
- `qa/front_blink_comparison.png`: open, half, closed.
- `qa/phone_scale_strip.png`: approx. 117px opaque-head width; the preview canvas is 129px.
- `qa/front_guide_overlay.png` and `qa/turn25_guide_overlay.png`: guides applied to assembled faces.
- `qa/ear_split_comparison.png`: live bare head, healed bare head, reconstructed ear.
- `qa/front_*.png` and `qa/turn25_*.png`: offline assembled QA only.
- `preview.html`: local review animation.

## Not verified

No repository or live `rig.ts` was available here. This does not prove per-frame layer replacement, neck continuity with the torso, real mobile performance, actual pose cancellation, or compatibility with other face states. Claude should run the swap, frame-step, same-size render and reduced-motion/cancellation tests against its current branch before enabling by default. Inspect the art in daylight and the actual night wash. No prior scene, bird, scoring, countdown or leg art has been altered.
