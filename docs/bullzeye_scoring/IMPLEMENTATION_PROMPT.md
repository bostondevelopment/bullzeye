# BullzEye — normalized ruler and scoring implementation

Act as a senior game systems engineer working in the existing BullzEye repository. Inspect the actual code, tests, data, current production/preview behavior and git status before editing. Preserve unrelated work. Implement the following architecture end to end, not just a proposal. Do not deploy or rewrite historical results without explicit approval.

## Goal
Separate ruler presentation, normalized accuracy, and target placement. Every ruler has five equal visual sections (six major ticks), but its numerical range and scale are question-specific. Players can select continuously between ticks subject to sensible input precision. Support linear and logarithmic scales. Equivalent visual misses must receive identical scores regardless of units, scale or range. Preserve the existing Bully rig, scenery, target art, animation, share UI and timer behavior; do not redraw assets.

## Read the supplied artifacts
- SCORING_SPEC.md: normative math, boundaries, migration and UI rules.
- test_vectors.json: reference cases; adapt into the existing test framework.
- scoring_curves.csv: reference values for tuning and regression.
- ruler_reference.svg: visual layout reference, not a replacement game asset.
- simulate.py: reproducible synthetic baseline; also run the actual question-bank and crowd simulations in the repository.

## Implementation sequence
1. Audit the existing ruler placement, scoring, answer input, data schema, crowd model, target mapping, timer, API, receipts, share squares and tests. Identify all callers and legacy assumptions. Record baseline test results and existing score distributions. Treat filenames below as likely locations, not guaranteed facts.
2. Introduce a shared pure ruler transform and inverse for linear/logarithmic scales. Ensure rendering, dragging, keyboard input, answer reveal, scoring and crowd guesses all use the same transform. Keep internal precision separate from display rounding; score the actual submitted value. Validate ranges, scale and finite numbers. Avoid accidental answer leakage in pre-submit payloads beyond existing architecture; do not claim client-side secrets are secure.
3. Introduce a versioned normalized scoring configuration with initial half-life 0.20. Use the exact rounding and target thresholds in SCORING_SPEC.md. Keep the timer independent: no speed bonus or penalty unless already explicitly required by game rules; preserve timeout behavior. Do not alter ring art or animation. Map score monotonically to target radius using existing rig geometry; preserve existing direction convention and deterministic variation if applicable.
4. Migrate question data safely. Preserve existing effective bounds and scale initially where possible; replace span as a scoring input, not necessarily as legacy placement metadata. Support explicit min/max/scale or equivalent existing schema. Do not blindly convert every question to five decades or automatically narrow ranges. Keep existing daily seed and question ordering stable. Audit answer positions and flag predictable centering, awkward ticks, invalid bounds and misleading hints. Propose reviewed range changes separately when necessary. Same daily question must have identical ruler for all players.
5. Update crowd simulation to use the same scoring function and question presentation. Existing decade-based behavior may be retained for log questions only if meaningful; define and validate an appropriate linear model. Do not pretend normalization makes knowledge difficulty identical. Compare old/new distributions per question, scale, span and player skill, including random, midpoint-only and informed strategies. Report gold/red/blue/navy/white/miss frequencies, mean, median, quantiles, timeout behavior and edge effects. Compare half-lives .10, .15, .20, .25, .30. Keep .20 as default unless evidence warrants proposing a change for approval.
6. Update FAQ, build plan, score labels if misleading, API examples, tests and receipt schema. Preserve historical scores, version new receipts and avoid mixing incompatible leaderboard totals without a clearly documented policy. Inspect src/domain/score.ts, data/scoring.json, data/questions.json, docs/BUILD_PLAN.md, tests/domain/score.test.ts, placement.test.ts and shot e2e tests if present.
7. Run unit, integration and e2e tests, lint, typecheck, build and existing visual QA. Verify mobile and desktop, day/night, pointer/touch/keyboard, resize, endpoints, exact answers, timeout, share output, target ring boundaries and old receipts. Use existing preview infrastructure; capture before/after screenshots if available. Do not add unnecessary dependencies or raster assets.

## Acceptance criteria
- Five equal visual sections for every valid ruler; six major ticks; continuous guessing.
- Same normalized miss gives same score on different linear and log ranges.
- Score is symmetric in normalized distance, monotonic, bounded, exact answer = 100.
- Existing target and share thresholds remain intact; no visual regressions to Bully or scenery.
- Deterministic daily presentation; no systematic midpoint exploit introduced.
- Legacy receipts remain readable and unchanged; new results carry a scoring version.
- Tests include supplied vectors, inverse round trips, invalid inputs, ring boundaries, timer and historical compatibility.
- Report actual measured results, not invented performance or simulated production traffic.

## Final handoff
Provide changed files, architecture summary, migration strategy, baseline vs new simulation table, recommended half-life with rationale, test results, preview links/screenshots if available, unresolved issues and rollback steps. Explicitly distinguish synthetic simulations from real player data. Leave deployment and irreversible data migration pending approval. If repo behavior conflicts with this spec, document the conflict and use the least disruptive compatible approach; ask before irreversible changes.
