# Bully pose upgrade, revision 2

Branch `v6-design`; checkpoint tag `v6-immersive-checkpoint` (472bc93). Not deployed.

Images in `docs/art-v6-pose-r2/`:

- `contact_sheet.png`: all 12 states, normal and x-ray.
- `before_after_shot.png` and `before_after_reactions.png`.
- `defect_full_draw.png`: the reported defect, before and after.
- `night.png`.

Interactive preview: run `npm run dev`, then open `/tools/character/index.html`. It has:

- every reaction and the idle loop;
- speeds 1, 0.5, 0.25 and 0.1×, a scrubber with ±16 ms steps and key-moment buttons;
- joint markers, bone and IK overlays with reach circles, X-ray and layer tint, night;
- the checkpoint rig side by side (Show before);
- a readout of bone lengths, hand-to-string distance and active layers.

## Problems found

| Defect                                               | Cause                                                                                                                                            |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Bow arm appears out of the chin                      | The whole `arms` layer sat above `head`, so the far upper arm was painted across the muzzle.                                                     |
| Crossed forearms at full draw                        | Inside `arms`, the far (bow) arm was drawn above the near (draw) arm.                                                                            |
| Paws float over everything                           | Both paws were in one `paws` layer above the bow and head.                                                                                       |
| Bow across the waist in idle and the sad reactions   | The bow hand was 21 units from its shoulder (elbow folded flat), and the bow rotation was 62–70°.                                                |
| Draw hand detached from the string early in the draw | The bow stayed at a fixed grip point about 80 units from the near shoulder, but the arm reaches only 56. IK clamped and the paw hung in the air. |
| Bow arm never extends                                | The grip was a fixed stage point, not a point the bow arm reaches from its shoulder.                                                             |
| Elbow flips                                          | The draw side chose between two IK solutions each frame by elbow x, so it could switch branches mid-move.                                        |
| Bow jumps on release                                 | The recoil offset was applied at full strength in the first frame.                                                                               |

## Fixes

**Depth.** The layer order is now `armFar → bowBack → body → armNear → head → armNearFront → bowFront → arrow → handNear`.

- The torso hides the far shoulder, and the head hides the far upper arm.
- While he shoots (prepare through impact), the whole drawing arm is drawn over the head, as in the checkpoint rig (revised after review: under the head it looked wrong there).
- At rest and in the reactions, the drawing upper arm passes under the head. A masked copy of the far end of the forearm, plus the paw, sit above it, so only the hand and the end of the forearm cross the face (cheer fist, facepalm).
- The drawing arm moves between the two by a short fade, timed in each reaction to a moment when the arm is clear of the head. In the facepalm it never clears the head, so the fade is longer (170–320 ms after impact) and comes as the hand rises.
- This is localized occlusion, not a global z-order change.

**Bow depth.** The bow and the paw holding it move together between `bowBack` (relaxed, at his far side) and `bowFront` (shooting).

- In every state the order from back to front is bow hand, bow, arrow: the bow passes over the fingers wrapped around its grip, and the arrow lies over both.
- The switch happens only while the bow is held out clear of the body: at the start of the raise and at impact.
- Frame-difference scans across both switches show no spike (no pop).

**IK** (`math.ts`). `bend` is now continuous from −1 to 1.

- Each pose states which way each elbow bends, and blends interpolate it, so elbows change side smoothly.
- Bones keep their existing lengths (28/28). Between the two bends, the elbow slides across the line, so the bones foreshorten rather than separate.

**Wrist.** Paws can lock to an angle instead of following the forearm: the hook stays square to the string, and the facepalm palm lies flat.

**Shooting** (`poses.ts`, `scene.ts`).

- The bow is held by the far arm from its shoulder anchor: close and low at nock (arrow pointing down-forward), rising and pushing out to a near-straight arm 8° above the aim line at full draw.
- The draw hand sits on the nock throughout (tested within 10 units), anchoring under the jaw at full draw.
- The scene computes aim and the arrow from this real grip.
- Release: the bow kick ramps in over 40 ms. The draw hand opens and springs back past the jaw to the collar.

**Reactions.** The bow stays in the far hand, held out at his side where its whole curve reads.

| Reaction            | Free arm                                         |
| ------------------- | ------------------------------------------------ |
| Cheer (bull)        | Fist raised beside the head, clear of the face   |
| Inner               | Fist pump at the belt                            |
| Strong              | Hand on the belt                                 |
| Outer               | Arm relaxed at the side                          |
| Disappointed (edge) | Limp arm, bow sagging, head dropped              |
| Facepalm (miss)     | Palm flat over the eyes, elbow up under the chin |

**Package angle deviation.** The package's −15/−18° bow angles for cheer, miss and facepalm are illustrative, in its own frame. Here they map to +6/+1/+2° (top tipped slightly away from the head), so the top limb clears the muzzle and the bow doesn't lie across the body. Idle uses 14°.

**Character-local anatomy.** All anatomy is in character-local units and goes through the character scale (mobile 1.15×), so it is independent of the responsive scene shift.

## Assets

**Used from the package:** none.

**Rejected:**

- `parts/` arm, forearm, bow and arrow pieces: lower resolution than production (upper arm 110×64 vs 157×93 px). The ±45/90/135 variants are rotated copies of the same drawing, not new perspectives, and the rig already rotates the production sprite at full quality.
- `source/`: the same rotated candidates.
- `painted/` and `diagrams/`: used as pose reference only.

**Still missing** (real perspective art would lift the result further):

1. A foreshortened near forearm, seen end-on, for full draw, where the forearm points toward the viewer.
2. A near upper arm with the elbow raised back, for a high draw elbow. With 28/28 bones and the shoulder under the head, the draw elbow sits partly behind the head.
3. A far paw wrapped around the riser, seen from the back of the hand, for the extended bow arm. The current grip paw is a front view.
4. An open, fingers-spread draw paw for the release.

## Tests and performance

**Checks:**

- Lint and typecheck: pass. Biome now ignores the pose package folder, like the earlier kits.
- Unit tests: 174 pass (30 new in `tests/client/anatomy.test.ts`), covering:
  - IK continuity and bone length;
  - both hands within reach every 10 ms of every reaction;
  - the bow always in the far hand, with no jump;
  - no elbow flips;
  - the hand on the string through the draw;
  - bow depth switches only when clear of the body;
  - cheer fist off the face, facepalm on it;
  - the drawing arm over the head for the whole shot, under it once settled, never changing in one jump.
- e2e (accessibility included): desktop 65/65, mobile-360 65/65.
- Build: pass. The scene chunk is 158 kB (99 kB gzip).

**Frame time during a shot** (p50 / p95), unchanged from the immersive baseline:

| Viewport     | Frame time          |
| ------------ | ------------------- |
| 1440×900 @2× | 16.7 / 16.7–16.8 ms |
| 390×844 @3×  | 16.7 / 16.7–16.8 ms |

Measured in desktop Chromium only. No real-device testing has been done.

**Not yet checked by hand:** every quality tier and reduced motion in the preview. Reduced motion uses the same poses without breathing or recoil.

## The bird

The bird on the target now has an idle life of its own (`src/client/shot/bird.ts`, `birdRig.ts`), on an 11-second loop in step with Bully's. Still with reduced motion. Stills: `docs/art-v6-pose-r2/bird_idle.png`.

- **Slow wingbeat** (1.7 s): the wing is cut out of the resting picture along its own outline and rocked about its shoulder, mostly downward over the tail so the cut never opens. The body lifts a touch on each downstroke, as if the wing were keeping it up.
- **Blinks**: an eyelid in the head's blue closes over the painted eye.
- **Pecks** twice at the rim.
- **Flutters up** when Bully lifts the bow, using the strip's wingbeat pictures.

A head turn to look at the player was tried and removed: the strip has no face-on head, and a drawn one did not match the painted body. Art that would allow it, and improve the rest:

1. A painted face-on head (and a three-quarter head for the turn), matching the strip, on its own layer.
2. The resting bird as separate layers: body, near wing, head, so nothing has to be cut out of a flat picture.
3. A short slow-hover wing cycle (4 to 6 frames) for the resting pose.
