# V6 integration: reconciled interface

Branch `v6-design`, based on `main` at 53defbf (the live V5 build). Not deployed.

The approved reference (`bullzeye_art_kit_v6_chatgpt/reference/approved_direction.webp`) sets the direction. The V5 animation is kept as it is: Bully, his rig and pivots, IK, faces, bow flex and string, arrow flight and impact, reactions, the bird, the target geometry and the aligned ring mapping. V6 adds a painted interface around it. Every value and label is live HTML.

## Asset selection

The pieces were compared side by side on light, dark and magenta backgrounds, and then in the running game (`compare/v6`).

| Component                                                      | Chosen                                                                | Why                                                                                                                                                                                   | Runtime file                  |
| -------------------------------------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| Logo                                                           | ChatGPT `ui/logo.png`                                                 | 529 px wide against Claude's 338, so it stays sharp at 2× on phones. It matches the reference lettering. Its magenta-keyed edge was cleaned.                                          | `ui_logo.webp` 34 KB          |
| Score sign                                                     | ChatGPT `ui/score_panel.png`                                          | 418 px against 346, with crisper rivets and evenly painted edges that stretch well as a nine-slice frame.                                                                             | `ui_sign_score.webp` 10 KB    |
| Streak sign with flame                                         | ChatGPT `ui/streak_panel.png`                                         | Has the flame painted in. Claude's streak sign is blank and needed a separate flame.                                                                                                  | `ui_sign_streak.webp` 12 KB   |
| Settings button                                                | ChatGPT `ui/settings.png`                                             | 261 px against 100. Downscaled to 168 px (58 CSS px at 3×).                                                                                                                           | `ui_btn_settings.webp` 9 KB   |
| Legend tray                                                    | ChatGPT `ui/legend_panel.png`                                         | Clean pill ends that stretch well. Claude's points bar is a cut-out from the picture and shows stretch marks.                                                                         | `ui_tray.webp` 14 KB          |
| Gold (90+) medal                                               | ChatGPT `ui/bull_selected.png`, with the baked glow removed           | It is the bull medallion from the reference. The baked glow had a magenta fringe, so it is masked to the rim, and the selection glow is drawn in CSS.                                 | `ui_medal_gold.webp` 9 KB     |
| Red, light blue, navy, white and miss medals                   | ChatGPT `icons/ring_*.png`                                            | They cover all six outcomes, including a miss, and map one to one onto the approved ring colours. Claude's medals are 86–94 px cut-outs of the picture's five tiers and have no miss. | `ui_medal_*.webp` 6–7 KB each |
| Card, settings panel and results stat frames                   | ChatGPT score sign, reused as a nine-slice frame                      | One painted wood frame across the whole interface, with no extra download.                                                                                                            | shared                        |
| Page backdrop                                                  | V5 `env_scene_day` and `env_scene_night`, as small pre-blurred copies | The same countryside as the scene, with no runtime blur. Only the active theme's copy is fetched.                                                                                     | `ui_backdrop_*.webp` 3–5 KB   |
| Sound and mute buttons                                         | ChatGPT, kept as masters only                                         | The game has no sound, so no control ships. See "Not added" below.                                                                                                                    | none                          |
| Bully, rig, bird, target, arrows, scenery                      | **V5, unchanged**                                                     | Neither V6 kit has calibrated rig parts. Claude's single painted pose cannot animate, and ChatGPT has none.                                                                           | unchanged                     |
| Claude `range_clean.png`, `bully_aim_full.png`, props, effects | Not used in production                                                | The scenery's grounding and crop do not register with the calibrated rig. They stay in the kit as references.                                                                         | none                          |
| Lettering, numbers, labels                                     | Live HTML (Bricolage Grotesque 800)                                   | Never baked into images.                                                                                                                                                              | none                          |

Cleaning: every ChatGPT edge pixel carried key spill (100% of partially transparent pixels were magenta-tinted). Edge pixels now take the colour of the nearest opaque pixel, and alpha is unchanged. Native-size cleaned masters are in `docs/art-v6/masters/`. The script is `scripts/artkit/v6_interface.py`.

## What changed in the game

- Header: the painted logo (an `h1` whose text is visually hidden), live Score and Streak signs and a painted Settings button. On phones the signs stack beside the logo in one 56 px row.
- Settings panel (native `<dialog>`, which handles focus and Escape): game mode, units, and a new Day/Night/Auto look setting saved per device. Mode and units moved here from the header.
- The play card is parchment in a painted frame. The accuracy legend sits under the scene. While the player answers, it shows only on screens at least 1040 px tall, so on phones and laptops the question and Lock stay as high as in V5 (measured within 10 px at 1280×900, 1440×800 and 1280×720). Once the arrow lands the hit ring's medal lifts, glows gold and gives off a single ring of light (twice for a bullseye). The others dim slightly. Screen readers hear "…, your arrow" on that medal.
- The header score waits for the arrow, as the reveal numbers already did.
- Gold main buttons and wooden secondary buttons, with hover, pressed, focus and disabled states. A gold plaque caption, a wooden Skip button, a gold rating ribbon, and wooden stat signs on the results.
- Reduced motion turns off every V6 animation and transition. The highlight itself stays.
- If the interface art fails, each frame falls back to solid wood colour, so text stays readable. This is covered by a test.

Not added (gameplay or features the reference shows that the game does not have):

- **Points per ring (+400 … +30) and score 720.** The scoring is unchanged (up to 100 accuracy plus up to 50 crowd bonus per question), and the legend shows the accuracy each ring needs.
- **Streak ×3 multiplier.** The streak sign shows the existing daily streak in days, and nothing multiplies.
- **Sound.** There is no audio in the game, so the sound button is left out. A proposal, if wanted: four short sounds (draw, release, thunk, cheer), muted by default, saved per device, under 40 KB in total.

## Performance

Measured locally (Chromium, 390×844 at 3×, three runs per row, median) against the V5 build of `main`:

|                                       | V5                  | V6                                                    |
| ------------------------------------- | ------------------- | ----------------------------------------------------- |
| Interface art, first question         | 0 KB                | 126 KB (all `ui_*`, the active theme's backdrop only) |
| Animation art and code                | unchanged           | unchanged (same files, same hashes)                   |
| CSS (gzip)                            | 4.1 KB              | 6.2 KB                                                |
| Frame time during the shot, p50 / p95 | 16.0 / 18.0 ms      | 16.0 / 17–18 ms                                       |
| Frames over 20 ms per shot            | 1 (the first frame) | 1 (the first frame)                                   |
| Largest contentful paint (local)      | 40 ms               | 40 ms                                                 |

The local static server in this test re-downloads some images that GitHub Pages would serve from cache. It does this equally for V5 and V6, so totals measured with it are inflated, and the table counts unique files. On phones the legend's art is fetched while the player answers, so it is ready before the shot.

## Tests

- `npm run check`: lint, types and 138 unit tests pass, including a new test that the legend's labels match the ring mapping.
- `npm run e2e`: 126 pass (63 desktop, 63 at 360 px). New checks: the legend lights the same ring as the arrow, reaction, caption and description on all eight tier cases and on the plain-target fallback; the legend waits for the arrow; the game still works when all interface art fails; Night is saved and switches the scenery; Settings opens from the keyboard and Escape returns focus. The axe WCAG A/AA scan passes on the ask, reveal and results screens.
- Updated tests: mode and units are pressed through Settings, the question pips moved from `.status` to `.progress`, and the finished-day test allows the interface art.
- Not done: testing on a real phone.

## Comparison

`compare/v6/build.sh [out] [port]` builds V5 from `main`, plus this branch three ways (Claude art, ChatGPT art as supplied, reconciled) with the same layout, and a page that drives all four at once: phone or desktop size, Day or Night, a shot at any ring, Skip, Next and New round. The comparison build is the only one that reads `?skin=`, and production builds drop that code.
