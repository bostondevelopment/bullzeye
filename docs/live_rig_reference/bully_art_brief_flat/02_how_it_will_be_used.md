# How each requested asset will be used

`01_what_to_draw.md` says _what_ to draw. This says _what the game does with it_ — the motion
it takes part in, how long it is on screen, how big it actually is, and what is checked when it
lands. Read it before starting: several of the requirements below only make sense once you know
the sprite is on screen for a tenth of a second.

---

## 1. The sizes this art is really drawn at

Measured in the running game on 22 Dec 2026, not calculated.

|                            | Scene             | Pixels per stage unit                 | Head assembly on screen | Eye overlay on screen |
| -------------------------- | ----------------- | ------------------------------------- | ----------------------- | --------------------- |
| **Phone** (375 px wide)    | 339 × 255 CSS px  | 0.848 (×1.15 character scale = 0.975) | **117 × 136 px**        | ~38 × 27 px           |
| **Desktop** (1024 px wide) | 1024 × 492 CSS px | 1.652                                 | **194 × 224 px**        | 65 × 46 px            |

On a 2× or 3× phone screen those become 234 or 351 device pixels wide. Drawing at the requested
**5 px per stage unit** (a ~511 px-wide head) leaves comfortable headroom at every density and
matches the existing structural parts exactly.

`14_size_on_screen.png` shows the live head at all four of those sizes side by side.
**The leftmost one is the real test.** If a detail is not legible there, it is decoration that
costs download size and nothing else.

---

## 2. Priority 1 — the camera glance (items 1–5)

### What the gesture is

While the player is taking their time over an answer, Bully glances at the camera: _are you going
to shoot or not?_ Today the game fakes it by sliding the eye sprite and tilting the whole head a
few degrees, because every head asset is drawn at one angle. It reads as "he looked over", and
that is the most the present art can honestly do. These five assets replace the fake with a real
turn.

### The timeline the art has to survive

The gesture is **1500 ms**, start to finish:

| Time           | What is on screen                                    |
| -------------- | ---------------------------------------------------- |
| 0 ms           | `20_master_head.png`, the normal three-quarter view  |
| 0 → 260 ms     | turn out: three-quarter → **25°** → **front**        |
| 260 → 1180 ms  | held on the **front** head                           |
| 620 ms, 855 ms | **blink**, 95 ms each — front eyes closed, then open |
| 1180 → 1500 ms | turn back: front → **25°** → three-quarter           |

Two consequences, and they drive most of the requirements:

- **The 25° head is a transition frame, on screen for roughly 130 ms each way.** It exists so the
  turn does not pop. It will never be looked at. Do not lavish detail on it; do make sure its
  silhouette sits convincingly between the other two, because a bad in-between frame is more
  noticeable than no in-between frame at all.
- **The front head is held for nearly a second**, at 117 px wide on a phone, with the player
  staring straight at it. That one is the hero. It is the only new asset that gets real scrutiny.

### What drives what, in code

| Asset                               | Driven by         | Mechanism                                                                        |
| ----------------------------------- | ----------------- | -------------------------------------------------------------------------------- |
| `head_front.png`, `head_turn25.png` | the glance driver | swapped into the `head` layer, which rotates about the **neck marker (70, 122)** |
| `face_eye_front_*.png`              | `pose.face.eye`   | the existing `'open' / 'blink'` channel, one sprite holding **both** eyes        |
| `face_mouth_front_flat.png`         | `pose.face.mouth` | the existing mouth channel                                                       |
| `face_brow_raised.png`              | `pose.face.brow`  | the existing brow channel                                                        |

The game drives blink, brow and mouth **independently of head angle** — he can blink mid-turn, and
he does. So the face cannot be baked into the head sprites. Deliver the heads with **no eyes, brow
or mouth**, and the overlays separately, exactly as the live art is built today.

### Registration — the part that will cost us a week if it is skipped

The three heads are swapped between mid-motion. If the neck pivot moves even slightly between
them, his head jumps. Please deliver, alongside each head:

> (`18_EXAMPLE_guides_overlay.png` shows one.) A **same-canvas, same-size guides PNG**, transparent, with a 4 px magenta dot at each of: the
> **neck pivot**, the **near-eye centre**, the **far-eye centre**, the **mouth centre**, the
> **brow centre**, and where the **near** and **far ear** attach.

That one extra file per head removes every guess. We read the dots, write them into `rig.json` as
markers for that view, and the overlays land correctly without a single round of eyeballing. The
neck pivot must land within **±1 stage unit (±5 px at native density)** of the one in
`10_MATCH_THIS_head_open.png`.

### Specific to the front view

The live three-quarter head shows both eyes in one sprite with the far eye foreshortened to 0.60
of the near one, and the eye pair sits 22.2 units right of the head's centre. **On a front head
both eyes are the same size and the pair is centred.** That is a different drawing, not a
reflection, and it is the reason item 3 is a separate sprite rather than a reuse.

The front eye sprite must stay on the **130 × 92 px canvas with pivot (65, 56)** that every
existing eye uses. Keeping the canvas is more important than raising the resolution: the canvas is
what makes the sprites interchangeable at runtime.

---

## 3. Priority 2 — the ear (items 6–7)

The rig already has an `ear` marker at **(50, 100)**, a `head/ear` group wired up in `rig.ts`, and
a live `pose.rot.ear` channel that the idle animates. All of it currently moves nothing, because
the ear is painted into `20_master_head.png` and no part belongs to that group.

Cut the ear out as its own sprite and the flick works with **no code change beyond registering the
part** — a quick 8–12° rotation about that marker over about 180 ms, used as punctuation on the
glance and occasionally during the idle. Supply the head with the ear removed and the fur behind
it completed, plus the ear as its own sprite with its attachment point marked.

The far ear (item 7) is not drawn anywhere in the game today. It is needed for any head angle
nearer than about 30° to front, so items 1 and 2 need it whether it ships separately or baked in.

---

## 4. Delivery rules

- **PNG masters, transparent, no matte.** We generate the WebP derivatives in the build; do not
  supply WebP. Masters are kept as the source of truth.
- **No baked shadows, glows or outlines.** Parts are composited plain over one another and the
  layer order does the work. A baked shadow will show up as a hard edge against the part it was
  drawn over.
- **No night variants.** Night is one flat translucent wash laid over the finished scene, so every
  part is drawn once, for day.
- **Match the live masters' colour**, not a screenshot. `04_palette.md` and
  `15_palette_swatches.png` list the dominant colours sampled straight from the shipped art —
  fur `#D66D26`, hat `#222A08` / `#57611E`, horn `#FAD69E`, feather `#DF2B0A`.
- **Do not work from the earlier concept kit.** Twenty-two of its twenty-nine runtime candidates
  were rejected, the heads because they are a different design rather than a different angle.
  `01_what_to_draw.md` explains why in detail.
- Suggested filenames are in the gap list and are what the code will expect.

---

## 5. What happens when the art arrives

Each asset is checked against these before it goes anywhere near the game:

1. **Canvas and pivot** match the spec, read from the guides PNG, not by eye.
2. **Swap test** — the three heads are cross-faded at 60 fps with the body still; the neck must not
   shift by more than a pixel at desktop size.
3. **Overlay test** — every existing eye, brow and mouth state is placed on the new head via its
   markers and must land inside the face.
4. **Readability** — judged at 117 px wide, the phone size, not at full resolution.
5. **Silhouette** — the 25° head's outline must interpolate between the other two without the
   horns or hat brim jumping.
6. **Round trip** — the full 1500 ms glance is frame-stepped and compared against the current
   pupil-only version; the real turn has to be better, or we keep the fake one.

Anything that fails is reported back with the measurement that failed, not with a vague note.

---

## 6. What is _not_ wanted

- **No dust or effects art.** The seven dust and grit sprites from the earlier kit were accepted
  and are in use.
- **No hoof.** The front leg is now split into thigh, shank and hoof from the existing
  the front leg master and bent with IK; it reads at phone size. Item 8 in the gap list is conditional
  and currently not expected to be needed.
- **Nothing in the scenery, target, stand, bow, arms, tail or bird.**
