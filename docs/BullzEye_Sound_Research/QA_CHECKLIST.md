# Sound quality and integration acceptance

## Listening test (human)
Run the old and proposed mixes at the same perceived level. First play isolated A/B (randomized order if convenient), then the same game scenario. Do not judge volume as quality. Score each 1–5: identity fit, clean sound, readability on phone, timing, comfort after repetition. Reject clipping, background voices/music, strong noise, excessive reverb or copyright uncertainty.

| Scenario | What good sounds like |
|---|---|
| Draw/release/flight | Creak leads to a concise elastic release, a separate airy arrow pass; no sword swing or doubled snap. |
| Overshoot and timeout fall | Different short movement cues; falling ends before the ground strike. |
| Hit and bullseye | Distinct satisfying attack; progressively larger feedback, no huge bass reliance. |
| Hoof stomp / dirt rake | Earth contact in sync with hooves, distinct from target/arrow effects. Dust animation and sound agree. |
| Bully reactions | Same animal identity; warm happy, expectant or sheepish, not angry/distressed. No abrupt chops. |
| Bird | Brisk flight, softer return; chirp isn't piercing or repeated constantly. |
| Timer / lock | One gentle 10s cue; five small ticks; one distinct timeout; lock sounds like setting a wooden latch, not cash register. |
| Results | One natural musical finish with consistent timbre/key; kind low score; no pile-up from the final shot. |
| UI | Quiet short taps; no chatter or lag during rapid input. |
| Ambience | Optional only, seamless, almost subliminal. |

Listen on iPhone/Android speaker (not only studio headphones), laptop and earbuds. Play at least 5–10 rounds, test day and night, mute and lower volume. Ask whether the mix becomes tiresome. Keep P3 only if a positive contribution is obvious.

## Signal/build tests
- [ ] Current and candidate original assets licensed; source hash/credits/cuts recorded, no unauthorized audio.
- [ ] Exact source bounds measured and valid; natural attack/tail, no clipped/transient click caused by trim.
- [ ] 44.1 kHz mono AAC 96 kbps; no unintended stereo phase cancellation/overs after conversion; actual duration and file size measured.
- [ ] Compare baseline/candidate loudness at equal perceived level; retain dynamics; measured peaks safe with worst overlapping mix.
- [ ] Mix never masks the hit or lock; soft UI remains subordinate. Natural playback rate, no jingle pitch jitter.
- [ ] Core and optional asset budget, cache/preload/lazy-load behavior measured, build reproducible.
- [ ] File names and variant groups map to correct runtime cues; no immediate same-take repetition for randomized cues.

## Behavior tests (fake clock/player, integration)
- [ ] 10 warning fires once per question when threshold crossed.
- [ ] Final ticks exactly once at each 5..1; alternate A/B; no tick at zero.
- [ ] Timer expired while tab hidden: no catch-up sound barrage; correct timeout once.
- [ ] Lock via touch/click/keyboard plays once on valid transition; invalid/duplicate clicks no lock cue.
- [ ] Timeout does not play lock cue; manual lock cancels timeout and old ticks.
- [ ] Resize/orientation changes retain actual contact-event sync.
- [ ] Bird/hoof sounds only when corresponding animation occurs; cancel if aborted by lock/shot.
- [ ] Rapid dragging rate-limited; no queued tick backlog; same controls remain responsive.
- [ ] Results stinger exactly once per completed round, not on reload.
- [ ] Mute, route changes, question advance, timeout and old scene token cancel scheduled playback.
- [ ] Reduced motion, early navigation, silent browser, autoplay lockout, user gesture unlock.
- [ ] Optional ambient default off, lazy load, mute/hidden/theme transitions cancel/fade cleanly.
- [ ] No gameplay/score changes, no JS console errors, no audio-induced frame hitch or blocking.

## Final review
Attach actual per-cue manifest and candidate vs baseline comparison. Record who listened, device, status and selected candidate. Unlistened candidates remain provisional. Run the repo's existing lint/typecheck/unit/e2e/build commands and report actual results. Owner approval before default changes/deploy.
