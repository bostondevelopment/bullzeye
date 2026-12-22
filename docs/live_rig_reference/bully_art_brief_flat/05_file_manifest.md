# Where every file here came from

Exported from the BullzEye repository at commit `1748756bc815`, branch `bird-v9`.

The nine `*_master_*.png` files are PNG re-containers of the WebP files the game ships.
Decoding a WebP and saving it as PNG is lossless, so these are **pixel-identical to what the
game draws** — only the container changed, so they can be dropped into any chat. The SHA-256
below is of the PNG in this set, not of the original WebP.

| File                                  | Pixels      | From                                                                    | What it is                                                                              |
| ------------------------------------- | ----------- | ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `00_READ_ME_FIRST.md`                 | —           | written for this handoff                                                | Orientation and reading order.                                                          |
| `01_what_to_draw.md`                  | —           | docs/live_rig_reference/.../gaps/artist_gap_list.md                     | The seven assets, with canvases and tolerances.                                         |
| `02_how_it_will_be_used.md`           | —           | docs/live_rig_reference/.../usage/how_the_new_art_is_used.md            | How each asset is animated, and the checks it must pass.                                |
| `03_geometry_and_numbers.md`          | —           | docs/live_rig_reference/.../geometry/rig_geometry.md                    | Coordinate system, pivots, layer order, measured figures.                               |
| `04_palette.md`                       | —           | generated from the shipped masters                                      | Dominant colours per part, sampled.                                                     |
| `06_marker_positions_in_renders.json` | —           | geometry/panel_boxes.json                                               | Exact pixel position of every rig marker inside each render above.                      |
| `10_MATCH_THIS_head_open.png`         | 618 × 708   | assembled/idle_head_open.png                                            | The head to match. Live render, transparent, 5 px per stage unit.                       |
| `11_head_blink.png`                   | 618 × 708   | assembled/idle_head_blink.png                                           | Same head, eyes closed. Same canvas and origin as 10.                                   |
| `12_head_look_toward_viewer.png`      | 618 × 708   | assembled/idle_head_look_toward_viewer.png                              | Same head, eye sprite slid toward the viewer. This is the fake glance we are replacing. |
| `13_full_character.png`               | 1114 × 1319 | assembled/idle_full_character.png                                       | The whole character in the production idle, for context and proportion.                 |
| `14_size_on_screen.png`               | 1097 × 583  | palette/head_readability_strip.png                                      | The head at the four sizes it is really drawn at. The leftmost is a phone.              |
| `15_palette_swatches.png`             | 954 × 1390  | palette/palette_from_live_masters.png                                   | Colours sampled from the shipped art.                                                   |
| `16_game_day_desktop.png`             | 1280 × 900  | screenshots/baseline_day_desktop.png                                    | The game as it ships, day, desktop.                                                     |
| `17_game_night_phone.png`             | 375 × 812   | screenshots/baseline_night_phone.png                                    | The game as it ships, night, phone. Night is one flat wash over the same art.           |
| `18_EXAMPLE_guides_overlay.png`       | 1308 × 892  | generated from assembled/idle_head_open.png + geometry/panel_boxes.json | What a guides file should look like. Shown on white; yours should be transparent.       |
| `20_master_head.png`                  | 511 × 483   | src/client/shot/art/head.webp                                           | The fur head. The ear is painted into this. — 511 x 483                                 |
| `21_master_hat.png`                   | 398 × 205   | src/client/shot/art/hat.webp                                            | The hat. — 398 x 205                                                                    |
| `22_master_horn_near.png`             | 117 × 133   | src/client/shot/art/horn_near.webp                                      | Near horn. — 117 x 133                                                                  |
| `23_master_horn_far.png`              | 91 × 103    | src/client/shot/art/horn_far.webp                                       | Far horn. — 91 x 103                                                                    |
| `24_master_feather.png`               | 257 × 230   | src/client/shot/art/feather.webp                                        | Hat feather, its own rotating group. — 257 x 230                                        |
| `25_master_face_eye_open.png`         | 130 × 92    | src/client/shot/art/face_eye_open.webp                                  | Eye sprite, both eyes in one. Canvas 130 x 92, pivot (65, 56). — 130 x 92               |
| `26_master_face_eye_blink.png`        | 130 × 92    | src/client/shot/art/face_eye_blink.webp                                 | Closed eyes, same canvas. — 130 x 92                                                    |
| `27_master_face_mouth_flat.png`       | 115 × 40    | src/client/shot/art/face_mouth_flat.webp                                | Neutral mouth. Canvas 115 x 40, pivot (60.2, 22.7). — 115 x 40                          |
| `28_master_face_brow_sad.png`         | 130 × 92    | src/client/shot/art/face_brow_sad.webp                                  | The only brow that exists. Canvas 130 x 92, pivot (65, 56). — 130 x 92                  |

## SHA-256

```
668a0443a3cfa6ab77133787643b54d2328c31093a6416e10bd9830350ca57b4  00_READ_ME_FIRST.md
91fe3ec3b0246e530191bf6078d6a6b355443329eef1725cb1657231978f5471  01_what_to_draw.md
c3422dd52dbb354a94dce669f99688eb77db81f3f13d41e9f1a20568fa17bc16  02_how_it_will_be_used.md
1c8f09f339edf06b0bb553ab38c8774df960361b97c60fd5460f646f04517212  03_geometry_and_numbers.md
27b11ceb19b7634c4e0a8b36f161f66f9351bf2d7aaae3e724c817f0468a5b44  04_palette.md
0af7a8f0138c63d260fa2d6faf9c13d0cab8e1d2c809a1372efb63f6d67c61bd  06_marker_positions_in_renders.json
35cce3015a6ba06647c9da526225811154fd36cf2718ae78d77df1893f23b430  10_MATCH_THIS_head_open.png
6fb9c6bab624011bbf6fe1b01655abd276efd0652951c0f8349ef6f68f52db0e  11_head_blink.png
324a4272c1cddfabef5510e2a7baa1f6cedd537e657e4cfea80bfa3924b73a62  12_head_look_toward_viewer.png
f11afe372efeeb6f0987230ae264cf18d8c259d698a1c177cdc9944a5910088e  13_full_character.png
9feac05c498d66886f35bc320e82698b74ec2d38068f623d0f4fd9333090f18a  14_size_on_screen.png
4b9edc13995519a117a180264c0a357c2c7c718a7d58846af5f52619dbd1b7f2  15_palette_swatches.png
c8dbecc130a204329e589dcbfb91ed5a8a9696b9badeb8d862d2f1baa966e9d6  16_game_day_desktop.png
fc186d56b924448c34106b499f94c0137b51a977c068a7223c0da87acde31b7d  17_game_night_phone.png
e0b7595eaedd5fb51e00f70372c3d2f08b5ab71f006ce3c8b3d79651921c3a67  18_EXAMPLE_guides_overlay.png
6dba230b3ae8ada29ad6144b329c41aef28113d8b81a37beac0f5697b0803404  20_master_head.png
59f218568afa64a388623f9b1a510c8f9e8b31e7fe635616bf8de75fbb503183  21_master_hat.png
d00e8ea3cbff5c577f8bffbbe0084affe81933334f55135f15d002a69b80ed12  22_master_horn_near.png
90341fc790233ae6e8dd881d54d38d62c69081f2e647f9fa7856f2cef129d32e  23_master_horn_far.png
9710c5d50e41e6d5c955c77b56be3fd0e6089aaf1e6ceb9a29eb78392faaa6a1  24_master_feather.png
84d4c025d095ef36a5b2ef93c5b6470a82b91de97b5e9ffae6f00e7cb924935e  25_master_face_eye_open.png
61701050fd3fc539daa15a03436efb1a56e9428a17b482a554ebe79747bd7818  26_master_face_eye_blink.png
f782dc0d69d27ff07ec73a89d5783ddf5f39c99f72767b51453fb99222b37762  27_master_face_mouth_flat.png
0f1f2fc35cc66a243b0e709d733f2740cafc70abcd86278dce69f89f5d33ff39  28_master_face_brow_sad.png
```

The working tree at export time carried unrelated in-progress work (a countdown timer and a
bird animation). None of it touches the art in this set.
