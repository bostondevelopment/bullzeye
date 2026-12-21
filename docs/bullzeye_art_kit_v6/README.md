# BullzEye art kit V6: Bully's Archery Range

Every piece of the approved picture (`reference/approved_picture.png`, 1983 x 793), as separate files.

Open `demo/index.html` to see them put back together with live text. Click a medal to move the highlight, or the speaker to mute it. Narrow the window for the phone layout.

| Folder | What is in it |
| --- | --- |
| `ui/` | Logo, blank Score and Streak signs, sound and settings buttons, loose icons (including muted), blank points bar, five medals |
| `character/` | Bully aiming, arrow, bird, and his separate pieces in `parts/` |
| `target/` | Target with the arrows removed, board and stand apart, three stuck arrows |
| `effects/` | Highlight glow (1x and 2x), flame, impact burst, chirp burst, ground shadows |
| `props/` | Bull banner, hay, rock, two barrels |
| `background/` | The range with everything removed, and a mask of the areas that were rebuilt |
| `existing_bully_v5/` | The parts of the Bully that is live in the game now, with their rig, so he can already move |
| `reference/` | The approved picture, baked lettering to match, earlier cheer and miss poses |

- `manifest.json` lists each file with its size, position and status (`ready`, `partial`, `reference`).
- `layout.json` has text positions, medal slots, target ring geometry, draw order and the phone crop.
- `PROMPT.md` is for the coding assistant that builds this into the game.
- `ART_PROMPT.md` is for an image generator, to paint what the picture does not show.

## Limits

- Everything is at the picture's own size. Nothing was upscaled, so it is slightly soft on large, high-density screens.
- This Bully has one pose. He cannot be animated from these files alone: his body, cheek and parts of his arms are hidden behind other things. See `ART_PROMPT.md`.
- Areas of `range_clean.png` behind Bully, the target and the signs were rebuilt from the surrounding paint. They look right at normal size, less so close up.
- The signs, bar and target were also cleaned this way where text, medals and arrows used to be.
- The picture's lettering is not a font file. The demo uses a heavy sans-serif from your computer.
