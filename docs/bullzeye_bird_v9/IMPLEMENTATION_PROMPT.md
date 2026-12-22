# Claude Code — BullzEye bird V9 integration

I liked the V7 bird artwork, but V8 was not acceptable: tiny, lower-quality crops and multiple poses baked into one image. V9 supplies independently painted transparent PNGs per new pose, plus the untouched V7 directional flight PNGs. **Use these actual individual files. Do not redraw them as SVG, cut birds out of reference sheets, bake a target into sprites, or silently replace them with a different-looking bird.**

## 1. Inventory and approval
- Preserve the existing production bird and gameplay as a fallback. Create a checkpoint first; work on a separate branch.
- Read `README.md`, `manifest.json` and `QA.md`. Open `preview.html` and inspect real assets on day and night backgrounds.
- Compare every new sprite to the approved V7 art in `reference/` and to the live bird. Reject wrong direction, duplicated bird, clipped feather, inconsistent identity, or unwanted baked-in object. Report missing/rejected frames rather than inventing substitutes. Do not claim full readiness without live tests.

## 2. Register the sprites
- Art is delivered as native PNG masters with transparency. Normalize visual body scale against the current bird (head/body dimensions, not the whole wing/tail silhouette). Do not stretch or upscale.
- Manually review torso anchors for airborne frames and foot-grip/contact anchors for perched, crouched, push-off and touchdown frames. The target rim is world geometry, not artwork. Plant the feet on the same real target-rim point without float or penetration.
- Compute target top from existing responsive target transforms and actual circular rim. Recalculate on resize/theme. Allow front toes in front of the rim and rear contact behind if needed; use simple occlusion masking, not baked-in targets.
- Use native masters for calibration, then optimize runtime WebP derivatives if useful. Preserve the original art.

## 3. Motion state machine (manifest sequence order)
Implement perched, looking, perch_turn, anticipation, takeoff, flight, air_turn, approach, landing and settle. Keep bird movement independent of the archer, timer and scoring timeline. Avoid teleporting or hard-flipping when changing state.

- **Perch:** `sprites/perch/` gives directional poses; rotate through front or rear as appropriate. Keep grip planted.
- **Head turns:** use `sprites/look/` as full-bird expression/look keyframes if visually consistent. Keep the feet planted and body orientation unchanged. Blink and chirp sparingly.
- **Takeoff left and right:** matching perched sprite → anticipation/crouch → wing-opening → push-off → lift → climb → flight loop. Keep feet planted until push-off; transition to the torso anchor on a continuous eased path.
- **Landing left and right:** matching flight loop → approach → brake → reach → contact → settle → perched. Decelerate and move feet toward target top. Reach/contact are not interchangeable. Retain the same world contact while settling.
- **Flight:** yaw and flap phase are separate tracks. Use V7 directional assets plus new rear (180°) frames. Right→left via front [90,45,0,315,270], via rear [90,135,180,225,270]; reverse for the two left→right paths. Exact rear means back of bird, not face. Choose adjacent yaw at matching flap phase; use eased curved paths, subtle banking and perspective scale. Never slide sideways through a reversal or substitute a seated sprite for a flying one. The 180° midstroke can repeat on rising/falling phase if manifest specifies reuse.
- Match existing bird size. Avoid covering the question, timer, score, controls, results or arrow landing. Ensure bird leaves the target area before impact. Trigger takeoff in response to the appropriate existing game event, land after shot settles; keep paths deterministic in tests. Avoid constant distracting activity.

## 4. Modular components
`candidates/parts/right/` contains separate art candidates for head, eyes, beak, body, wing states, tail and feet. They are not an automatically registered rig. Inspect them against the assembled perch. Use only after matching actual neck, wing root, tail root and foot attachment pivots; ensure hidden overlap and correct z-order (far wing/foot behind body, tail behind body, torso, near wing, head, eyes/beak). Check for floating limbs, seams, duplicated eyes and mismatched shading. Do not apply right-profile parts to different yaw without matching artwork. **Prefer the complete full-bird frames for directional actions.** Do not compromise visual quality to force a modular rig.

## 5. Motion lab and QA
- Build a standalone preview first: perch yaw, left/right head looks, blink/chirp, left/right launch, left/right touchdown, four airborne reversals, flap phase, pause, replay, frame-step, slow motion, day/night and mobile/desktop.
- Show target contact and torso pivots, selected PNG filename and frame time. Add a calibration editor/export if needed; persist corrections in versioned manifest, not just localStorage.
- Review all frames at enlarged and production scale. Check alpha edges against both themes, identity, feet, wing silhouettes, seams and transition jitter. Report any frames withheld.
- Test 360/375 px mobile and desktop; check actual mid-range phone if available. Respect prefers-reduced-motion (static perch or minimal motion), no flashing or layout shifts, no decorative accessibility announcements. Lazy-load noncritical variants, warm first-action assets while answering, preload before transitions, fallback on decode failure. Never block scoring/navigation.
- Preserve scoring, share squares, timer, UI, target, Bully and gameplay. Add tests for state sequences/heading, interruption, resize, image failure, reduced motion and no interference with gameplay. Run lint, typecheck, unit tests, browser tests and production build. Report real-device/network results only if measured.

Review with me before switching the production default or deploying. Include side-by-side V7/V9 recordings, accepted/rejected frames and any remaining artwork gaps. No deployment without explicit approval.
