# The old bird and the new one, side by side

Both birds, in the real game, on the same question, at the same instant.

The capture freezes the page's clock and steps it one 84 ms beat at a time, so frame _n_ on the
left and frame _n_ on the right are the same moment of the same round, and the animations play
back at exactly the rate they were shot at. Nothing is staged: these are screenshots of the
production build.

|            | perched                                    | idling                               | the departure                        | four moments of it                         |
| ---------- | ------------------------------------------ | ------------------------------------ | ------------------------------------ | ------------------------------------------ |
| 1440 × 900 | [desktop-perched.png](desktop-perched.png) | [desktop-idle.gif](desktop-idle.gif) | [desktop-away.gif](desktop-away.gif) | [desktop-contact.png](desktop-contact.png) |
| 1024 × 700 | [narrow-perched.png](narrow-perched.png)   | [narrow-idle.gif](narrow-idle.gif)   | [narrow-away.gif](narrow-away.gif)   | [narrow-contact.png](narrow-contact.png)   |
| 375 × 812  | [mobile-perched.png](mobile-perched.png)   | [mobile-idle.gif](mobile-idle.gif)   | [mobile-away.gif](mobile-away.gif)   | [mobile-contact.png](mobile-contact.png)   |

The perched and idle pictures are framed tight on the target, so the contact point can be judged.
The departure is framed wide, because the bird leaves to the right and clean off the stage.

## What to look at

- **Where the feet are.** The old bird stands about nineteen units below the top of the rim, which
  puts its toes inside the painted face. The new one stands on the topmost point of the rim
  circle, computed from the board's own geometry rather than matched to the picture by eye.
- **1024 × 700.** Until this round both birds were hidden here: the floating HUD ran in one row
  across the top of the target and the streak sign covered them. The score and streak signs now
  stack into a column below 1280 px, so the row is about 330 px instead of 530 and the target's
  top is clear. Both birds are visible in this picture because the fix is to the HUD, not to the
  bird.
- **The departure.** The old bird slides right and up on a fixed curve. The new one crouches,
  pushes off, opens its wings and climbs, then fades as it leaves. Both are clear of the target
  before the arrow reaches it.

## Making them again

    npx vite build
    npx vite preview --port 4173
    node scripts/art/compare-birds.mjs      # writes frames/
    python3 scripts/art/compose-birds.py    # writes the pictures above

`frames/` holds the raw bursts and is not kept: it is about 100 MB, and the two scripts rebuild it
in a couple of minutes.
