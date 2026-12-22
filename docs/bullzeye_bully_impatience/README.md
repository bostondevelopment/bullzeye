# BullzEye — Bully impatience animation expansion

An additive artwork and implementation handoff for the existing live BullzEye character. It does **not** replace the current game character, rig, bow, shooting animation, scoring, timer or scenery.

## Start here

1. Give Claude Code the ZIP and `IMPLEMENTATION_PROMPT.md`.
2. Review `reference/current_bully.webp` (the supplied live appearance), `guides/` (new pose references), and `preview.html` (offline individual-frame viewer).
3. Read `manifest.json` and `MOTION_SPEC.md`; inspect `QA.md` for limitations and any withheld candidates.

## New artwork (one isolated transparent PNG per pose/effect)

- `sprites/head/`: a short turn toward the camera, front-facing expressions, and blink phases. These are whole-head assemblies including hat, feather, horns, ears, eyes, muzzle and nose ring. Use them as temporary replacement groups; do not stack them over the old assembled head.
- `sprites/leg/near/` and `sprites/leg/far/`: the five new phases of an individual hoof-scrape cycle. Near means the screen-left/drawing-hand side in the provided right-facing idle pose; far is the screen-right/bow-hand side. Use existing planted legs between cycles.
- `candidates/hoof/`: alternative hoof-only components with small fur overlap cuffs. Only use if the existing leg rig supports a separate hoof, or if a carefully registered split is appropriate. They are alternatives to the full-leg sprites, not an extra layer to draw on top of them.
- `sprites/dust/`: separate animated dust/grit textures; nothing contains a hoof, ground plane or character.
- `guides/`: complete-character **pose references only**, not runtime sprites. Use existing rig for actual shoulder motion and shooting.

Do not reuse or recreate the earlier arm, glove, bow, arrow, torso, belt, quiver, tail, normal head, and planted-leg artwork unless the game actually lacks a needed piece. The earlier V4 kit and pose-upgrade R2 contain those assets. The exact live repository and its calibrated manifests were not provided, so these new PNGs are candidates requiring live registration. `manifest.json` records actual canvas size, alpha bounds, SHA-256, proposed frame order, and candidate anchor positions. Anchor estimates are not anatomical measurements.

Suggested implementation order: shoulder shrug first (existing rig), near hoof scrape with dust second, optional far hoof variant third, camera glance and blink last. Integrate behind a preview/debug toggle before enabling for users. Keep the old idle as fallback. Do not deploy automatically.
