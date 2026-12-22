# Motion and integration specification

## Character and camera

The reference image is the current character from the game, facing screen right toward the target. It establishes style and approximate pose. Near = screen-left free drawing-hand side. Far = screen-right bow-hand side. Do not confuse these with the character's anatomical left and right. Preserve the actual live rig's coordinates and mirror convention, not the reference's screenshot pixels.

## Behaviour suggested defaults (configurable, not changes to scoring/timer)

Three escalating signals per unanswered question, never a continuous distracting loop. If the game has a countdown, use visible active answering time as a fraction of its existing duration, e.g. shoulder loosen at 25%, hoof scrape at 50%, camera glance at 75%. If no countdown, use approximately 6, 12, 18 seconds elapsed. Do not start an event when there is no time left to finish comfortably; skip it instead. For short durations omit events or use a shorter glance rather than interrupting gameplay. Trigger each at most once per question. Do not change the duration or timer rules. If a player submits, the question changes, a shot starts, a modal opens, the tab becomes hidden, or the round ends, cancel/fade the impatient action and restore ordinary idle or let the shot take over. No persistent dust after leaving the scene. Don't punish the player or change points. Respect reduced-motion and accessibility. Normal blink and tail sway may continue only where they don't conflict with the active layer.

## A. Shoulder loosen (0.7–0.9 seconds)

Use current rig and `guides/shoulder_shrug.png`, `guides/shoulder_release.png` as reference. Implement small shoulder elevation/depression and arm loosening, with two modest cycles. Near arm: ease upward/outward, rotate shoulder by ~4–8 degrees and wrist/elbow naturally, then relax. Far arm: much smaller counter-movement, keep bow hand and riser connected, bow essentially upright, no accidental draw or bow-string deformation. Use existing IK/pose target constraints and sleeve caps. Head can respond by a very small counter-tilt; feather and tail follow existing animation. Both hooves remain planted, torso does not hop. No new arm sprites required. Use smooth easing and a neutral return.

## B. Hoof scrape (one ~0.8 second cycle, optional second)

This is a two-legged mascot pawing dirt, **not** a literal four-legged bull kick. The far leg stays planted during near-leg pawing. The body subtly shifts weight toward the supporting leg and may lean forward 1–3 degrees; keep torso, head and bow aligned. Use the opposite variant only when the near leg is firmly planted and bow grip still correct. No airborne body, no third leg, no aggressive charging or displacement of Bully across stage.

| Phase | Suggested ms | Contact and movement |
|---|---:|---|
| Existing planted idle | 100 | Both hooves grounded; weight shifts toward support |
| `01_lift` | 105 | Active hoof rises; slight bent leg |
| `02_reach` | 120 | Active hoof reaches forward screen right, toe down |
| `03_toe_contact` | 80 | Toe reaches ground in front of original plant position; first dust seed |
| `04_rake_back` | 140 | Toe scrapes backward screen left along dirt; dust/grit travels backward |
| `05_recover` | 100 | Active hoof lifts just enough to return to plant location |
| Existing planted idle | 180 | Hoof returns to original ground point; body weight returns to center |

Use the live planted leg and exact calibrated hip anchors. Preserve hip-to-hoof scale as much as possible; full-leg candidate art may extend into the hidden tunic region or need slight positional tuning. The base of the green hem must overlap the upper leg so no shoulder-like hip fur bulge, disconnected leg, or double upper thigh appears. In the toe-contact and rake phases, **lock the active toe's contact point to the dynamic ground plane** as the hip moves; use world coordinates and existing character scaling. The active hoof travels horizontally along the ground, not through it. Support hoof anchor remains fixed; contact shadow follows each actual hoof. Dust should only spawn when active toe makes contact or drags, not when it's airborne. If an optional second scrape is used, wait ~160 ms and use smaller movement/dust; no infinite stamping.

The `candidates/hoof/` alternatives are not extra body parts to render at the same time as a complete leg. If used with a split-leg rig, register ankle joint and occlude fur cuff; use only one hoof per leg. Prefer full-leg replacement if it actually fits the live rig, otherwise retain the existing rig and use its rotations/IK with hoof-only art. Never visually compress the whole character or overwrite the neutral planted leg.

## C. Dust effects

The dust is warm sandy dirt in daylight, desaturated and tinted with existing night grade at night. Use `sprites/dust/01_contact.png` at first contact, `02_leftward_rake.png` while scraping, `03_rising.png` as dust expands, `04_full_cloud.png` at peak, `05_dissipate.png` with decreasing opacity; optional `06_settle_stomp.png` only when hoof settles with noticeable impact. `grit.png` is a separately emitted small group of dirt flecks, not part of the cloud.

- Dust origin is exact active toe/ground intersection. For scrape direction screen left, place the spray root on its right edge and let puffs move left, then lift gently. Use opposite horizontal orientation only if the actual hoof moves in opposite direction. Scale to about hoof-width at first, growing to ~1.5–2.2 hoof widths; low height, no giant smoke cloud. Fade out in ~450–750 ms. Use 1–3 small layered sprite instances max; tune to readable target, timer, and question. Avoid overly opaque hard edges or a baked ground rectangle. The original scene never changes.
- Main cloud z-order: above the ground/background, behind both legs/character and tail where appropriate. Tiny escaping grit may be drawn over the active hoof, at low opacity, in a separate foreground layer; the support foot and torso remain visible. No dust over the face, UI, question text, target or countdown. Use current contact shadows; dust is not a shadow replacement.
- Dust lifetime is independent of leg render but bounded and cleaned up on cancel; no unbounded emitter. Reuse decoded textures. With reduced motion disable dust and scraping or use one restrained static pose.

## D. Camera glance + blink (~1.2–1.6 s)

Body remains in the live screen-right three-quarter idle stance, bow hand unchanged. Only rotate the visual head toward the viewer using the new whole-head replacement groups. Existing normal head is the first and last frame. Proposed order: live idle → `turn_30` → `turn_15` → `front_open` → `front_half_closed_matched` → `front_closed_matched` → `front_half_closed_matched` → `front_open` → optional `front_impatient` (short expectant look) → `turn_15` → `turn_30` → live idle. Use fast blink (approx 40/65/40 ms) and a short readable direct-to-player hold (~400–550 ms); return gracefully. Do not transition via a crossfade that shows two heads, two rings or two sets of horns. Register individual layers using collar/neck, ears, eyes, broad head height (not feather tip), muzzle and hat brim. Ensure silhouette continuity and preserve the live proportions. Independently generated frames may require scale/offset correction. The unsuffixed blink frames are alternate candidates; the matched pair is preferred because it was generated from the front-open image. Prefer matching front blink states, use existing rig eyelids if compatible, or withhold mismatched candidate. If full-head swap is visibly inconsistent, use the existing head for shoulder/hoof, keep the glance disabled pending adjustment rather than forcing low-quality art.

The full-head group includes hat, feather, horns, ears, face and nose ring; hide the corresponding existing groups atomically while it is active, including blink overlays. When the live head is restored, resume existing blink and feather/nod state. Keep head in front of near shoulder as current layering requires. No torso turn, no new bow, no temporary arrow in hand. Do not add dialogue or a warning label; the expressive look communicates impatience.

## Motion priority and interruption

`idle_normal` < `idle_impatient_shoulders` < `idle_impatient_scrape` < `idle_impatient_glance` < `aim_draw_release_reaction` (existing gameplay always has priority). Only one impatient action at a time. If a shot is triggered mid-pose, cancel the idle action immediately and reconcile to approved shoot pose through the existing transition; never wait for dust or glance. Use `requestAnimationFrame` or current timeline, not an independent uncontrolled loop. Idle overlays are visual state only; the answer flow and countdown logic remain unchanged. Cancel pending triggers when answer changes, suspend when document hidden, and reset on next question. No replay after tab return for backlog.
