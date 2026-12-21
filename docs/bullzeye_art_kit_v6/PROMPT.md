# Prompt: build the V6 look into BullzEye

Paste this into Claude Code, in the BullzEye project.

---

Integrate art kit V6 from `docs/bullzeye_art_kit_v6/`. The goal is that the game looks like `reference/approved_picture.png`. Read `README.md`, `manifest.json` and `layout.json` first, and open `demo/index.html`: it already assembles the picture from the files.

**Keep as it is**
- The scoring formula, share card, saved results, streak rules, questions and ring placement (`src/domain/`).
- Bully stays on screen for the whole round, waiting while the player answers, with the question underneath. He shoots on Lock In.
- Keyboard use, screen-reader text, reduced motion, and the plain-target fallback if art fails to load.

**Build**
1. **Scene.** `background/range_clean.png` behind the picture area, using the crop in `layout.json` on phones. One scene serves light and dark themes.
2. **Header.** The logo, Score sign and Streak sign with live text, and the sound and settings buttons. Buttons need pressed, focus and muted states and a touch area of at least 44 px.
3. **Points bar.** Blank bar, five medals, live labels, and the glow on the tier the shot reached. The five names match the game's reactions: `bull`, `inner`, `strong`, `outer`, `edge`. A `miss` lights nothing. Before a shot, nothing is lit.
4. **Target.** `target/target_clean.png` is seen at an angle. Place arrows with `target_rings` in `layout.json`, so the ring an arrow lands in is always the ring that was scored.
5. **Question panel.** Restyle the question, slider, input and Lock In to suit the wooden signs, keeping text at 4.5:1 contrast or better.
6. **Phone.** At 375 x 660 the picture, question, slider and Lock In must fit without scrolling. Shrink the picture first. If the points bar does not fit while answering, show it with the result.

**Decide with me before building**
- **Point values.** The picture shows +400, +240, +120, +60 and +30. The game gives up to 100 for accuracy plus up to 50 for beating the crowd. Recommended: keep the scoring and show the accuracy each ring needs (100, 90+, 80+, 50+, 10+). Do not change scoring to fit the picture.
- **Streak x3.** The game's streak counts days played, not a score multiplier. Recommended: show the day count.
- **Sound.** The game has no sound yet. Do not ship a button that does nothing: add sounds or leave it out.
- **Settings.** Recommended: Daily or Practice, US or Metric, and light, dark or automatic theme.
- **Bully.** The new painting is one fixed pose. Until painted parts from `ART_PROMPT.md` arrive, keep the animated V5 Bully (`existing_bully_v5/`) in the V6 scene, scaled to the same height and standing on y = 755. Show me that next to the fixed V6 Bully.

**How**
- Work on a new branch. Convert art to WebP, load only what the screen needs, and report the download size before and after.
- Do not use files marked `reference`. Treat `partial` files as references unless the missing area stays hidden.
- Keep numbers and labels as real text, never baked into images. Match `reference/sign_score_720.png`; check the licence of any font you add.
- Update `docs/design.md` and run all unit and browser tests. Check phone and desktop widths, light and dark, reduced motion and slow loading.
- Show me screenshots at 375 px and 1280 px beside the approved picture. Do not push or deploy until I approve.
