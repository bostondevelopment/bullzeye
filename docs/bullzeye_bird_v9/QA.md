# V9 artwork review and production gates

## What the artwork review covers

- New poses are independently generated against the approved V7 or new V9 right-facing perch reference, rather than crops of a multi-pose sheet.
- Every included sprite is an individual PNG with an alpha channel. File dimensions, nonzero-alpha content bounds and SHA-256 are recorded in the manifest. Original V7 flight sources are copied without re-rendering.
- The eight perch directions and head-turn/expressions were visually checked as an overview; the rear flight candidates are genuinely back-facing. In the rear perch the wings sit slightly away from the body; the front and front-quarter perch candidates have a more open beak than the side poses. Evaluate these small expression/shape differences while stepping in the game.
- The true-rear recovery frame has a slightly different crest silhouette and tail fan than the other rear frames. Register and compare the cycle; do not invent extra frames if it flickers.
- Launch keyframes show a low crouch, raised wings, extended feet at push-off, a downstroke lift and high-wing climb. The wing-opening sprites already appear close to airborne; inspect foot registration before selecting that frame as a planted pose.
- Landing keyframes deliberately include distinct reaching toes and curled contact toes. The more open, near-frontal reaching silhouettes are a short braking/balance pose, not a replacement for the side-facing flight loop. Settle poses may need contact-position adjustment.
- Individual component artwork is a separate candidate library. No claim is made that it assembles seamlessly or has compatible scale or pivots. In particular, feet/eyes/wing root need calibration; some original folded/down wing alternatives have tail-like trailing feather shapes. Inspect the cleaner alternatives before selecting. Keep full sprites as the default.

## Not verified

- No actual BullzEye browser source, target dimensions, current animation manifest or real device has been provided in this turn. Therefore live calibration, contact realism, trajectory, occlusion, exact body-scale matching, WebP runtime weight, transition smoothness and performance remain unverified.
- Alpha bounds are not the same as anatomical pivots. The review page displays approximate candidate anchors only; do not adopt these without correction. Independent generated art may have small contour shifts, lighting changes or differences in facial expression. Resolve visually rather than masking a bad frame with excessive blur.
- The component set is for the right profile only; it is not a full multiview skeletal rig. Other views use the complete PNG poses. Do not silently mirror a part and claim it is a registered opposite-side part.
- The source PNGs are native masters; runtime derivatives should be optimized and loaded on demand. No full-size art download should be required before answering a question.
- The offline preview is an inspection aid, not a game implementation. It does not simulate the world-space path or validate the actual target. The local Chromium executable was unavailable, so browser rendering of this aid was not verified here.

## Acceptance checklist in Claude Code

1. Perch: all eight directions are distinct and feet stay on the chosen target rim; tail, head and wings change smoothly.
2. Head looks: no body flip; no tail jump; feet stay fixed. Blink doesn't resize the bird. Chirp doesn't duplicate beaks.
3. Takeoff: visible crouch, wing open, push, lift and climb; both directions; world motion starts at push-off.
4. Landing: approach, brake, reaching toes, actual contact and settling; both directions; contact appears naturally held on top of target.
5. Flight: loop flaps at all eight yaws; four distinct reversal routes; exact front and back mid-turn; no wrong-way lateral slide or two overlapping birds. Flap cadence independent of yaw.
6. Day/night, mobile/desktop, reduced motion, resize, interrupted reveal, image failure and real-device performance.
7. Preserve existing BullzEye user interface, timer, archer, scoring and results. No production deployment without approval.

## Final package inventory
- 59 newly generated native PNGs: 40 whole-bird poses and 19 separately generated component candidates.
- 28 untouched V7 whole-bird flight PNGs: 68 full-bird poses total.
- 87 individual artwork PNG files in sprites/ and candidates/ (2 optional wing alternatives explicitly withheld).
- 39 sequence definitions; no missing or withheld frames in the complete-bird sequences. Each of the four takeoff/landing sequences has five separately generated transition frames plus existing matching idle/flight endpoints. All eight flight yaws have four flap phases.
- All 20 takeoff and landing transition sprites were visually inspected in ordered left/right rows. Directions, toe configurations and broad stage differences are present. Reviewed the 19 component images; clean wing alternatives are preferred. All 59 new source PNGs have transparency.
