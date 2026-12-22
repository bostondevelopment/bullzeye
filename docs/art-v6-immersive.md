# V6 immersive layout

Branch `v6-design`, starting from the tag `v6-narrow-checkpoint` (commit `0dc8c16`). It changes the layout and
responsive behaviour only. Artwork, rig, scoring, ring mapping, daily rules, streaks, share thresholds, history and
storage are unchanged. Not deployed.

## What changed

**The scene adapts to the screen instead of stretching**

- `src/client/shot/sceneLayout.ts` is new. `layoutFor(width)` takes a scene width in stage units: 400 is the old
  composition, 960 the widest.
- The visible height is always 302 units, so the scene gets wider, not taller.
- Bully keeps his calibrated position and size. The scene's left edge moves so his chest sits at about 18–21% of the
  width.
- The target, its stand, the rock and the bird all move right together (`shiftTarget`, one offset in shared stage
  coordinates). The board's centre ends up at 73–78% of the width.
- The scenery is scaled evenly about the ground line to cover the width. It is never stretched.
- Past 800 units the gap stops growing and the extra width is just more scenery at the sides.
- The arrow's path, the ground-miss point, the off-by label clamp, the crowd ring, the accuracy arc and the board shake
  all use the moved board centre. Impacts therefore stay exact.
- The flight takes up to 45% longer on the widest scenes (340 → 493 ms). The extra time scales with the distance
  travelled, not with the window width.
- Rig-local coordinates, pivots, IK, bow flex and string, faces, reactions, ring geometry, the bird and contact shadows
  are untouched.
- `ShotScene.tsx` measures the stage, sets the `viewBox` (`xMidYMax slice`), and rebuilds the scene when the stage
  changes shape. Width goes in 20-unit steps, with a 160 ms pause so resizing doesn't thrash.
- A rebuild during the flight shows the settled result of the same shot (same ring, same medal).

**Layout** (`src/styles/layout.css`, new)

Immersive mode applies at 900 × 540 and up:

- The scene fills the window above one panel of fixed height, `clamp(268px, 33vh, 320px)` (276 px on screens 800 px tall
  or less). The narrow card and its 720 px limit are gone.
- The header floats over the sky: logo and date on the left, score and streak in the centre, Settings on the right.
  The overlay lets taps pass through to the scene.
- The legend stands in the grass between Bully and the target, and the result plaque sits just above it.
- The question and its result share the panel, so the scene never changes size during a round.
  - Answering: the question and the guess on top; the ruler beside the entry box and Lock.
  - Results: the question and ruler on the left; points, verdict, Truth/You/Crowd, the fact and Next on the right.

Below that size the layout is compact:

- Tablets (≥ 640 px wide) get a wider 560:302 scene with the legend inside it, and the same two-column panel.
- Phones keep the stacked layout: header, scene, panel. The legend appears under the scene once the arrow lands.
- Pages scroll naturally when content needs it; nothing is clipped.

**Other changes**

- On phones, when the keyboard opens, the focused number field is scrolled into view (`main.tsx`, `visualViewport`).
- Screens: `PlayScreen` is split into `.arena` (the scene and legend) and `.panel` (progress and content). The question
  and result markup is grouped into grid regions. No logic changed.

## Viewport fit (production build, both themes identical)

"Width" is the scene width in stage units. "Essentials" means the stage, score, Truth/You/Crowd, ruler, fact, the lit
medal and Next are all on screen at once, without scrolling.

| Viewport  | Width | Scroll height (ask / result) | Lock visible | Next visible | Essentials, no scroll                             |
| --------- | ----- | ---------------------------- | ------------ | ------------ | ------------------------------------------------- |
| 1920×1080 | 760   | 1197 / 1197                  | yes          | yes          | yes                                               |
| 1440×900  | 720   | 1017 / 1017                  | yes          | yes          | yes                                               |
| 1366×768  | 840   | 885 / 885                    | yes          | yes          | yes                                               |
| 1280×720  | 880   | 837 / 837                    | yes          | yes          | yes                                               |
| 1024×768  | 620   | 885 / 885                    | yes          | yes          | yes                                               |
| 768×1024  | 560   | 1024 / 1080                  | yes          | yes          | yes                                               |
| 390×844   | 400   | 947 / 1470                   | yes          | yes (pinned) | no: ruler, Truth/You/Crowd and fact need a scroll |
| 360×660   | 520   | 944 / 1450                   | yes          | yes (pinned) | no: same                                          |

- On desktops the scroll height is larger than the window only because the tagline and footer sit below the game. All
  the essentials are on the first screen.
- After a shot the page is never scrolled: the scroll position stayed at 0 in every run.
- No size scrolls sideways.

**Edge cases**

- Browser zoom (CSS viewport equivalents): 1280×720 at 125% (1024×576), 1440×900 at 125%, 1920×1080 at 150% and
  1366×768 at 110%. All are immersive, with Lock and Next visible.
- Long questions: 100 characters, longer than the longest real one (78), fits at 1280×720 and 1440×900 in both states.
- Resizing during the flight (1440×900 → 1024×768 → 1920×1080): the same ring is lit and the marks are kept. This is
  covered by an e2e test.
- Phone keyboard (390×844 with the visible area shrunk by 300 px): the field and Lock stay visible. This is a simulated
  keyboard; it needs checking on a real device.
- All tiers, image failures (scene art, UI art, the plain-target fallback), reduced motion, skip, theme switching,
  keyboard access and axe checks: the existing e2e suite, all passing.
- The finished-day screen keeps the narrow card. It is a scrolling summary, and the brief didn't ask for it to change.

## Tests

- `npm run check` (lint, types, unit): 144 passed. The new `tests/client/sceneLayout.test.ts` checks:
  - 400 units equals the old composition;
  - the gap never shrinks as the scene widens;
  - the scenery is scaled evenly and covers the width;
  - only the target group moves;
  - the width chosen for a given stage shape.
- e2e: 65 desktop and 65 mobile, all passed.
  - New: a laptop (1366×768) answers and reads the result without scrolling, with a scene wider than 700 units.
  - New: resizing during the flight.
  - Updated: the caption test now checks that the caption doesn't overlap the drawn board or stand. This works in both
    layouts. Before, it checked that the caption sat below the picture.
- Build: OK. No compare or kit files are in `dist`.

## Performance (local, against the narrow V6 checkpoint)

|                                                    | Narrow V6      | Immersive           |
| -------------------------------------------------- | -------------- | ------------------- |
| Main JS (gzip)                                     | 47.9 KB        | 48.3 KB             |
| CSS (gzip)                                         | 6.2 KB         | 7.2 KB              |
| Frame time during a shot, 1440×900 @2× (p50 / p95) | 16.7 / 16.8 ms | 16.7 / 16.7 ms      |
| Frame time during a shot, 390×844 @3× (p50 / p95)  | 16.7 / 16.8 ms | 16.7 / 16.8 ms      |
| LCP (390×844, local)                               | 72 ms          | 44 ms               |
| Rebuild after a resize                             | —              | one frame, 17–22 ms |

- No new images or dependencies.
- The rig data stays in the lazily loaded scene chunk. `sceneLayout.ts` doesn't import it, so the page can size the
  stage before the scene arrives.

## Artwork: is new widescreen scenery needed?

For now, the V5 1200×990 scenes are cropped and scaled to cover. This works, with two real limits:

1. **Sharpness.** At 1920×1080 the 1200 px picture covers about 1920 CSS px, which is a 1.6× upscale at 1× density and
   3.2× on Retina. It is visibly soft on large screens. Characters and the target stay sharp.
2. **Scale.** The scenery is enlarged by up to 2.4× to cover the width while the characters keep their size, so fence
   posts and rocks look large next to Bully on wide screens.

Neither blocks shipping, but the immersive layout really does call for a widescreen scene. Spec:

**Size and registration**

- Native size: 3840 × 1560 px (about 2.46:1), at 4 px per stage unit. It covers stage x −178 … 782 and y −60 … 330.
- A 1920 × 780 half-size export for phones and tablets.
- Ground line, where the feet and the stand's feet rest: stage y 285–298, which is image y 1380–1432 px.
- Horizon or fence line: around stage y 150, image y about 840 px. It should stay continuous across the full width.

**Zones to keep clear or quiet**

- Character zone: image x 790–1350 px, y 380–1432. Keep it a clear, flat ground plane with no props crossing it.
- Target travel zone: the board's centre moves between stage x 292 and 526 as the screen widens. That is image x
  1880–2820, with a rim of ±98 units and a stand of ±100 units, so image x 1480–3220 must be flat, open ground with no
  props.
- HUD-safe band: image y 0–480 px (the top 120 units). Keep it to sky, distant hills and trees, with no focal detail.
  The logo sits top-left, the signs top-centre, Settings top-right.
- Legend and plaque area: around the centre of what is visible, near image y 1200–1430 px. Keep it to low-contrast
  ground.
- Panel-safe: nothing below stage y 306 is ever visible. Image y 1464–1560 px is bleed only.

**Day and night**

- Identical dimensions and geometry, pixel-registered. Only the light and colour change.
- The rock beside the stand is a separate sprite at stage (341, 287) plus the shift. It is better dropped from the
  painting, or kept as a sprite in both versions.

**Cropping**

- The engine shows the window x0 … x0 + width, at the full 302-unit height, anchored to the ground.
- Narrower screens lose more of the left and right edges, and the target slides left across the ground. With this art
  the scenery would no longer be scaled up.

**Format**

- WebP, around q80. Aim for ≤ 450 KB at full size and ≤ 160 KB at half size.

## Preview

- Production build: http://localhost:4173/ (`vite preview`, serving `dist`).
- Narrow V6 for comparison: http://127.0.0.1:4180/v6/.
- Screenshots are in `docs/art-v6-immersive/screenshots/`:
  - `compare_*`: narrow vs immersive;
  - `{day,night}_{size}_{ask,result}`: each size in each state.

## Real-device checklist (not yet done; nothing here was tested on hardware)

- [ ] iPhone Safari, portrait:
  - collapsing and expanding the URL bar (dvh);
  - the number keyboard opening over the input;
  - Lock still reachable.
- [ ] iPhone Safari, landscape: safe-area insets around the notch, and which layout appears (compact vs immersive).
- [ ] Android Chrome (a mid-range phone): frame pacing of the shot; keyboard resize behaviour.
- [ ] iPad, portrait and landscape: the tablet scene with the legend inside; the immersive layout in landscape.
- [ ] Windows laptop at 1366×768 with 125% scaling (1093×614 CSS): Lock and Next visible without scrolling.
- [ ] macOS Safari and Firefox at 100%, 125% and 150% zoom.
- [ ] Ultrawide monitor (2560×1080 or 3440×1440): HUD clear of the target, background softness acceptable.
- [ ] Resizing or rotating during a shot: the result stays the same and nothing jumps.
- [ ] OS reduced-motion setting: the result shows immediately and the layout doesn't change.
- [ ] VoiceOver and TalkBack: reading order header → scene → panel; legend announcement; Settings dialog.
- [ ] Retina desktop: is the background softness acceptable until the widescreen art arrives?
