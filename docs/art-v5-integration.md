# V5 artwork integration (`bully5`)

V4's character, bow, target face and effects in the V5 scenery. `src/`, the scoring formula and the share-card thresholds are untouched.

- Preview: `/concepts/rig/rig-preview.html?set=bully5` (add `&theme=dark`, `&tier=miss`, `&ring=current`)
- Six-way comparison: `/concepts/rig/compare.html`
- Ring mappings: `/concepts/rig/rings.html`

## What changed from V4

| Area        | Change                                                                                                                                                                                                   |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Scenery     | Both backgrounds at native 1200x990 (3 px/u; V4 was 0.53). They replace the old scenery parts, so nothing is drawn twice.                                                                                |
| Day         | Slight haze above the clearing, so hills and castles stay behind the face and target. No blur.                                                                                                           |
| Night       | Regraded in the build from the day painting. The kit's own night file still read as a dimmed day (saturated blue sky, green leaves) and is not used.                                                     |
| Night light | One flat blue wash (17%) over the whole stage, under the effects, so character and scenery share the same light.                                                                                         |
| Ground      | Stand feet moved down 10 u to y = 297, against the guide's 298. Hooves were already there.                                                                                                               |
| Shadows     | Soft contact shadows under the hooves and each stand foot. The character's shrinks during a hop.                                                                                                         |
| Boulder     | The right stand foot lands on a painted foreground rock. A small cut-out of that rock (2 to 3 KB per theme) sits in front of the foot. It is the only piece lifted from the scene; there is no parallax. |
| Stand       | V4 art, cleaned: continuous outline, slightly darker wood, and a crossbar long enough to reach both legs (its plain middle is stretched).                                                                |
| Mobile      | Shows the full scene height. V4's crop clipped the feather on a hop.                                                                                                                                     |
| Loading     | Only the active theme's scenery is fetched. The other loads on a theme switch and swaps in once decoded.                                                                                                 |

## Performance

Same page, same Mac, 120 Hz display, V4 and V5 alternated, three runs per theme.

|                                        | V4           | V5           |
| -------------------------------------- | ------------ | ------------ |
| All WebP in the set                    | 469 KB       | 712 KB       |
| Downloaded, day / night                | 469 / 469 KB | 589 / 559 KB |
| Background, day / night                | 21 / 21 KB   | 151 / 121 KB |
| Ready to play, localhost               | 79 to 150 ms | 87 to 122 ms |
| Script per frame, median / p95 (day)   | 0.4 / 0.9 ms | 0.3 / 0.5 ms |
| Script per frame, median / p95 (night) | 0.3 / 0.7 ms | 0.4 / 0.7 ms |
| Frame interval, median / max           | 8.3 / 9.4 ms | 8.3 / 9.4 ms |
| Frames over 20 ms                      | 0 of 1544    | 0 of 1542    |

Script per frame counts only the animation callback, so it is not comparable with the 5.0 ms in the V4 report, which used another method. V4 was re-measured here. Not measured: a real phone, or a real network.

## Checks

All six tiers in light, at desktop width and 375 px; all six in dark at 375 px with low guesses, and all six in dark at desktop width; draw, release, flight, impact and settle; live playback; rapid theme switching; reduced motion through the page's own switch (instant result, no particles, all six tiers); Play all across six versions. No console errors. The rebuild is byte-identical, and the build refuses to overwrite a hand-edited manifest. Lint, types and the 90 unit tests pass.

## Visual assessment

- V5 looks like one picture. Character, target and scenery now share line quality, detail and light, which was V4's main failing.
- The character and target stay the strongest shapes in both themes and at phone width.
- Weakest parts: the stand (1.7 px/u) and bird (1.75 px/u) are softer than what surrounds them, noticeable only on large, dense screens. At night the character is still brighter than strict moonlight would allow; this is deliberate, for readability.
- On a phone the caption pill covers a little of the left stand foot.

## Ring mapping: recommendation

Use **Rings match the share squares** (`aligned`).

| Ring           | Accuracy  | Share square |
| -------------- | --------- | ------------ |
| Gold           | 90 to 100 | green        |
| Red            | 80 to 89  | green        |
| Light blue     | 50 to 79  | yellow       |
| Navy           | 20 to 49  | orange       |
| White          | 10 to 19  | red          |
| Off the target | under 10  | red          |

- **Score and arrow agree.** The ring always matches the square the player shares. None of the other mappings does this.
- **Gold means something.** In a simulation with the game's own crowd model, the current placement on this target puts 36% of guesses in gold and 23% in red. This one gives 6%, 8%, 26%, 34%, 13% and 12% from gold to off the target.
- **Beating the crowd still reads correctly.** Closer guesses always land closer in, so an arrow inside the crowd ring means the guess beat the crowd.
- **It fixes a mismatch in the live game.** Screen readers hear "Missed the board" for any accuracy under 20, but the arrow only leaves the rings below about 6.

Trade-off: distance no longer grows evenly with the size of the error. The ruler under the target already shows the exact error.

## Production blockers

1. Approval of the V5 preview and the ring mapping.
2. The rig exists only under `concepts/`. It has to be ported to typed code in `src/`.
3. A check on a real mid-range phone: frame pacing, and first load on mobile data.

No artwork blocks production.

## Optional refinements

- Stand and bird redrawn at 3 px/u.
- A separately painted night scene with a moon and lit castle windows.
- A drawing hand that grips the string in layers, and a separate ear layer.
- Three-quarter mouths at 3 px/u.

## Production integration plan

1. **Port.** Move the rig, poses and timeline into a typed module, with one `<ShotScene>` component. Leave out the debug overlays, the other mappings and the art sets before V5. Copy only the files the manifest uses.
2. **Placement.** Add one pure function, accuracy to radius, with unit tests at every band edge. Use it for the arrow, the crowd ring and the results-screen target. Compute the crowd ring from unrounded accuracy and cap it at the rim.
3. **Reactions and wording.** Set the reaction bands to 100, 90, 80, 50 and 10, and make the screen-reader text name the ring.
4. **Reveal.** Replace the bow strip and target in `RevealTarget`. Load the art while the player is answering, and fall back to the current target if it fails. Fade the scene in over about 200 ms, start the shot, then bring in the score at impact. Let a tap skip to the result, and keep Next available throughout.
5. **Results screen.** Same painted target with all five arrows, no character animation.
6. **Verify.** End-to-end tests for each band, reduced motion, both themes and image failure; accessibility checks; then the phone check before release.
