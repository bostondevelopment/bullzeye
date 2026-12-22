# Bully — art brief, start here

Every file in this set is at one level, named so it sorts into reading order. There are no folders
and nothing refers to a folder.

**This is the actual production character**, exported from the running game. Nothing was redrawn,
recoloured, mirrored or re-rendered by hand. Use it — and not any earlier concept kit or older
screenshot — as the reference.

## Read in this order

| File                         | What it is                                                          |
| ---------------------------- | ------------------------------------------------------------------- |
| `00_READ_ME_FIRST.md`        | this                                                                |
| `01_what_to_draw.md`         | **the actual ask.** Seven assets, with canvases and tolerances      |
| `02_how_it_will_be_used.md`  | what the game does with each one, and why the spec is the way it is |
| `03_geometry_and_numbers.md` | the coordinate system, pivots, layer order, measured figures        |
| `04_palette.md`              | colours sampled from the shipped art                                |
| `05_file_manifest.md`        | where every file here came from in the repo                         |

## The pictures

| File                                  | What it is                                                           |
| ------------------------------------- | -------------------------------------------------------------------- |
| `10_MATCH_THIS_head_open.png`         | **the head to match.** Live render, transparent, 5 px per stage unit |
| `11_head_blink.png`                   | same head, eyes closed, same canvas and origin                       |
| `12_head_look_toward_viewer.png`      | the fake glance we are replacing                                     |
| `13_full_character.png`               | the whole character, for proportion                                  |
| `14_size_on_screen.png`               | the head at the four sizes it is really drawn at                     |
| `15_palette_swatches.png`             | the colours, as swatches                                             |
| `16_game_day_desktop.png`             | the shipping game, day, desktop                                      |
| `17_game_night_phone.png`             | the shipping game, night, phone                                      |
| `18_EXAMPLE_guides_overlay.png`       | **an example of the extra file we need with each head**              |
| `06_marker_positions_in_renders.json` | exact pixel position of every rig marker in each render              |

## The masters to match

`20_master_head.png` · `21_master_hat.png` · `22_master_horn_near.png` ·
`23_master_horn_far.png` · `24_master_feather.png` · `25_master_face_eye_open.png` ·
`26_master_face_eye_blink.png` · `27_master_face_mouth_flat.png` ·
`28_master_face_brow_sad.png`

These are PNG, pixel-identical to the WebP files the game ships; only the container changed, so
they drop into any chat. Everything else in the character — torso, hem, legs, tail, quiver, bow,
arms, scenery, target, bird — is finished and is deliberately not included.

## The three things most likely to go wrong

1. **Drawing a different head rather than a different angle.** The fur head is **1.24 hat-widths**
   across. An earlier kit's heads measured 1.34–1.58× the live head at matched hat width, and all
   eight were rejected for it. Check this ratio before finishing anything.
2. **Skipping the guides file.** See `18_EXAMPLE_guides_overlay.png`. Without it we are guessing at
   registration and his head will jump when the sprites swap.
3. **Baking the face into the head.** The game blinks and moves the brow independently of head
   angle, mid-turn. Heads come with no eyes, brow or mouth.

## How the renders were made

They are screenshots of the production rig posed by the production idle code, with layers hidden so
one part can be photographed alone. They are not hand composites and not upscaled game screenshots.
Density is **5 physical pixels per stage unit**, native for the head, hat, horns and feather.

The eye and brow overlays are natively _less_ dense (3.36 px/unit) and are upsampled in the
composites, so they look softer there than they are. **Judge overlay sharpness from
`25_master_face_eye_open.png`, never from the composites.**

Night is a flat translucent wash over the same art, so there is no separate night art to draw.
