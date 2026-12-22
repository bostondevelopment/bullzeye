# BullzEye bird V9 — individually painted motion expansion

Use `IMPLEMENTATION_PROMPT.md` for Claude Code. Each runtime sprite is a separate PNG containing one pose. The native generated masters are left intact. Original V7 flight art is retained to preserve the approved character.

## Start here
1. Open `preview.html` locally to review individual sprites, animation order and direction.
2. Read `manifest.json`: yaw, frame order, suggested timing, transparency bounds, provenance and anchor status.
3. Review each motion on the actual archery target in the game, at final rendered size, in day and night mode.
4. Register each frame against the current bird. Do not normalize by whole-silhouette width, since tails and wings change the silhouette.

## Directories
- `sprites/perch/`: complete birds at different yaw angles.
- `sprites/look/`: complete perched expression and head-turn candidates.
- `sprites/takeoff/{left,right}/`: complete transition frames.
- `sprites/landing/{left,right}/`: complete transition frames.
- `sprites/flight/{000,045,090,135,180,225,270,315}/`: complete flight frames, including original V7 and new true-rear views.
- `candidates/parts/right/`: individually painted component candidates, **not a calibrated rig**. Use only after matching joints, scale, orientation, coverage and lighting. Complete bird sprites are the first choice.
- `reference/`: approved V7 visual comparison; never use the contact sheet as a runtime asset.

Yaw is world orientation, not a 2D rotation angle: 0° toward player, 90° right, 180° directly away, 270° left. Reuse yaw frames in reverse order for opposite turns while preserving the correct flap cadence and direction. Do not instant-flip mid-turn. The JSON identifies unavailable sequences and candidate artwork.

PNG masters are individually generated, not artist-registered layers. Anchor candidates are starting points, not approved registration. The actual target is intentionally absent. Calibrate grip and torso pivots in the live game; no gameplay or production code has been modified.
