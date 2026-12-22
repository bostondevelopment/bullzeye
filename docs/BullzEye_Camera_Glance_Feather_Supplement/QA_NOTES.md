# Amendment QA

## Verified offline

- Head PNGs retain 618 × 708 native canvas and unchanged neck/face/ear registration from the original delivery.
- The feather was removed by tracing the existing hat contour. All visible pixels at y ≥ 235 are identical to the previous candidates; the fur, horns, facial area and neck silhouette were not re-painted or moved.
- The new front feather has independently rendered red/orange barbs, a brown quill, and transparent borders. It uses a 257 × 230 native canvas at 5 px/u (scale .35); its visible alpha bbox is x54–225, y9–225. It is foreshortened to approximately 67% of the live feather's native horizontal span, while maintaining similar height. It is not a reflection.
- Review composites confirmed the plume emerges from behind the hat with no baked duplicate at −9.5°, 0°, +6° for both views. The 25° uses the exact decoded live feather. The new proposed attachment locations are front (240,248), 25° (250,247) in the assembled-head canvas. See JSON for the derived stage coordinates.
- Head guides preserve all prior dots and mark the new feather attachment. Feather guide marks the quill base at (196.5,226.4).

## Neck-join clarification (important, not a pass)

The amendment correctly requires that the head's own silhouette covers the torso join. This add-on preserves the prior candidates' exact lower shape and position rather than widening or distorting the face. But the attached live render and the candidate silhouettes differ. At the neck pivot row (y616), their opaque spans differ:

| Common canvas row | Live head span x, inclusive | 25° span x | Front span x |
|---|---|---|---|
| y600 | 182–552 | 197–512 | 179–489 |
| y616 | 212–538 | 221–481 | 211–458 |
| y625 | 237–524 | 247–460 | 225–443 |
| y640 | 265–452 | 291–410 | 274–399 |
| y650 | 281–430 | 307–371 | 299–372 |

Measured at alpha > 128 on the 618 × 708 canvases. The live reference includes the asymmetric muzzle; its total visible silhouette is not the exact location of the torso's hidden neck. All three cover the pivot (338.27,616.23), but the two alternates taper more quickly. Thus matching the prior anchor is **not** proof of complete neck coverage. No claim is made that the prior 1.24 fur-head/hat-width concern or neck gap is solved. The torso sprite is not in the supplied references. In the real game test the full head/torso and shoulder overlap at all head rotation extremes and phone scales. If any uncovered pixels/gap appear, do not ship the true turn yet; identify the exact required overlap contour and request a localized rear lower-fur correction. No separate visible neck part or stretch of the head.

## What was not tested

Actual project source, live rig state switching, gameplay, interpolation and device performance are not available in this offline kit. The attachments are proposed calibration, not previously measured live markers. Verify in your lab before enabling. The original front head's approximately 7% greater visible ear-to-ear/below-brim width remains disclosed in the prior kit; no claim is made that this add-on resolves it.
