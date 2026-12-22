# Amendment 1 to the Bully art brief

**This adds to the earlier set of 25 files. It does not replace it.** Keep working from
`01_what_to_draw.md`; everything in it still stands except the one change below.

I audited the whole rig against the brief after sending it and found one thing I had got wrong,
plus one small clarification. Everything else checked out: every face state the game can set
already has art, and no other part is missing.

---

## The change: the feather must not be baked into the heads

Items 1 and 2 asked for a "whole-head assembly: fur head, hat, **feather**, both horns, both ears,
muzzle, nose ring."

**Drop the feather from that list.** It is wrong, and it would show.

The feather is its own rotation group in the rig, pivoting at the quill base, and it sways
continuously — in the idle, while the player reads a result, and during every shot. If it is part
of a flat head sprite it freezes for the 1.5 seconds he is turned toward the camera and then snaps
back to wherever the sway had got to. Twice, every glance.

See `A1_feather_must_stay_separate.png`.

### So, revised

|       | Asset                          | Change                                                                                                                                    |
| ----- | ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | Straight-on head, 0°           | **without the feather**; everything else as before                                                                                        |
| 2     | Intermediate head, ≈25°        | **without the feather**; everything else as before                                                                                        |
| **9** | **Front-facing feather** — NEW | its own sprite, transparent, drawn to read from straight on. Mark the quill base on its guides file; that point is what it rotates about. |

**You do not need a 25° feather.** The turn through 25° lasts about 130 ms each way, and the
existing feather reads fine through it. Only the front view needs a new drawing, because the
plume is seen close to end-on there and the live side-on drawing will not do.

### The numbers it has to live with

- Pivot: the quill base, where it meets the hat band.
- Normal idle sway: **±3.5°**.
- Full range seen in the game: **−9.5°** (during a shot) **to +6°**.
- The live feather is 257 × 230 px native at the rig's 0.35 scale — the same density as the head.
  `A2_master_feather.png` is that file, pixel-identical to what ships, as PNG.

---

## Clarification: the neck join

Whatever neck coverage the bottom of the current head has, keep it, at every angle. The head sits
over the torso and there is no separate neck part — the head's own silhouette is what hides the
join. A front head that is narrower at the base than the live one will open a gap.

---

## Still true, and worth repeating

- Heads come with **no eyes, brow or mouth**. The game blinks and moves the brow independently of
  head angle, mid-turn.
- **No 25° eye, brow or mouth sprites are needed.** Both blinks in the gesture happen while he is
  held at the front, never during the turn, and we interpolate the overlay positions between the
  head angles from your guides files.
- A **guides file** with each head and with the new feather — same canvas, transparent, dots only.
- The fur head is **1.24 hat-widths** across. Check it before finishing.

---

## Files in this amendment

| File                                | What it is                                                |
| ----------------------------------- | --------------------------------------------------------- |
| `A0_READ_THIS_FIRST_amendment.md`   | this                                                      |
| `A1_feather_must_stay_separate.png` | what the change means, and the sway range                 |
| `A2_master_feather.png`             | the live feather, PNG, pixel-identical to the shipped art |
