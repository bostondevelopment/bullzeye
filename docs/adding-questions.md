# Adding questions: workflow for agents

This is the procedure for adding questions and answers to the bank, so that answers keep landing all over the ruler and across all magnitudes. Read it before you add anything. Sourcing rules and which sources are allowed are in [question-sourcing-plan.md](question-sourcing-plan.md). This file covers the game's data and the variety checks.

## What you control, and what the code does

| You set                                                        | The code does                                                                                                      |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| The question, its unit, and its definition                     | Places the ruler around the answer, for each puzzle                                                                |
| The answer (`truths.metric`, and `truths.us` for a US variant) | Chooses where the answer sits on the ruler, from a seed (mode, date or practice key, question id, unit system)     |
| `span`, the ruler's width in decades (1 to 6)                  | Keeps the answer between `truthMinFraction` and `truthMaxFraction` of the width (5% to 95% in `data/scoring.json`) |
| `hard`, the crowd's drift and spread (0 to 1)                  | Simulates the crowd                                                                                                |

**Never write a log ruler by hand.** Every question in the bank today is `scale: "log"` (the default — you don't need to write it), and has no `min`/`max` fields; the placement is automatic from `span`. A hand-placed ruler is what caused answers to cluster near the centre before.

A `scale: "linear"` presentation is also supported by the schema (`min`/`max` instead of `span`, a fixed range you choose, since there's no magnitude to hide), but **no linear question has been added yet** — the crowd model and a few UI details are still log-only. Don't add one without checking with whoever owns the scoring system.

## Variety, the thing to protect

Variety comes from three things:

1. **Magnitude.** Answers should spread across powers of ten. Pick answers that fill the thinnest decades.
2. **Span.** Spans should mix 2 to 6 decades. A wide span lets the answer sit far from the centre in decades, so the outer lines get used. A narrow span keeps the answer near the middle.
3. **Placement.** Placement is seeded and uniform across the band, so it is already varied. The checker confirms this.

`npm run questions:check` measures all three and exits non-zero when a check fails.

## Procedure

1. **See the current spread.**

   ```bash
   npm run questions:check
   ```

   Read the "Answers by power of ten" histogram and the span list. Note the decades with the fewest answers. Those are the ones to fill.

2. **Choose a candidate answer.**
   - It must be a single number with one agreed definition. Put the definition in the prompt, for example "in metres, measured at ...".
   - It must be stable. Avoid populations, prices, records, and anything that changes yearly unless the prompt fixes a date.
   - It should fill a thin decade from step 1. Prefer an answer whose magnitude is in a decade with fewer than average answers.
   - It must not be within 0.01 decades (about 2.3%) of an existing answer. The checker reports near-duplicates.
   - **It must not be workable from the prompt.** No calculation or count that the prompt's own words set up: unit conversions, doubling, handshakes, squares on a board, adding up the verses of a song. A player who can work it out is not estimating, and gets frustrated when the clock runs out mid-sum. A fact can still state context (a date, a location). `src/domain/mentalMath.ts` flags the wordings it knows, and `npm test` fails on a flagged prompt. It cannot catch every case, so re-read every new prompt for the same trap. If it flags a prompt that really does need estimating, add it to `REVIEWED` there with the reason.
   - Verify the fact against a primary or official source, or two independent sources. Record the source in the code comment or the sourcing data, as the sourcing plan requires. List its URLs under `sources` in a `data/drafts` file, then run `npm run questions:sources`, so players see them on the results page. A test fails if any question has no source.

3. **Pick the span.** Use this as the default, then vary it.
   | Span   | Use for                                                                               |
   | ------ | ------------------------------------------------------------------------------------- |
   | 2      | Tight, well-known quantities where the range is small (e.g. a building's floor count) |
   | 3 to 4 | Most questions                                                                        |
   | 5 to 6 | Answers that span many orders of magnitude, so far-out lines get used                 |

   Keep any one span under about 40% of presentations, or the checker fails.

4. **Write the question entry** in `data/questions.json`:

   ```json
   {
     "id": "example",
     "short": "Short label",
     "category": "games.video",
     "hard": 0.4,
     "presentations": {
       "metric": { "prompt": "How ... in metres?", "unit": "m", "span": 4 }
     }
   }
   ```

   - `id` is lowercase letters and digits only, and unique.
   - `category` comes from the list in `src/contracts/banks.ts`. The part before the dot is its family, and a puzzle takes at most one question per family. Families are what limit the calendar: a big family can only be used once a day, so add to small ones first.
   - Add `us` only if a US version is natural. It needs its own `span` and `fromMetric`, the factor that converts the metric answer to US units.

5. **Write the answer** in `data/answers.json`:

   ```json
   { "id": "example", "truths": { "metric": { "value": 828, "fact": "One sentence with the verified fact." } } }
   ```

   The US truth, if present, must equal the metric truth times `fromMetric`, within 1%.

6. **Check.**

   ```bash
   npm run questions:check
   npm test
   ```

   Fix anything reported. If a check fails only because of the bank's shape, adjust your choice of answer or span, not the thresholds. Thresholds live in `scripts/check-question-bank.ts`. Change them only with a reason in the commit message.

7. **Schedule them.**

   ```bash
   npm run calendar:extend
   ```

   This adds days to the end of `data/calendar.json`, using each question once and at most one per family a day. It never changes a day that is already there, and neither should you: players may have started it. Questions that cannot make a varied day wait for the next batch. `npm run calendar` shows how many days are left and warns below 30.

   If the calendar runs out, the daily game replays past days, oldest first, until more are added. Never delete a question that is on the calendar: the bank will not load.

8. **Report.** In the commit or hand-off, give the new question ids, their decades and spans, and the output of `npm run questions:check`.

## Holidays

`data/holidays.json` holds two or three questions for each holiday, one family each. They are never used on an ordinary day. A holiday asks them whether its day is on the calendar, gets added by `calendar:extend`, or is a replay after the questions run out. The list runs to 2027-12-24: add the next year's dates, with new questions, before then. A holiday already on the calendar must list the same questions there; the bank will not load otherwise.

## What the checker measures

| Check                   | Passes when                                                                                             |
| ----------------------- | ------------------------------------------------------------------------------------------------------- |
| Mental-arithmetic guard | No unreviewed prompt matches a known workable wording (heuristic only — see step 2); also in `npm test` |
| Decades covered         | Answers cover at least 6 powers of ten                                                                  |
| Largest decade share    | No one power of ten holds more than 30% of metric answers                                               |
| Distinct spans          | At least 3 spans are in use                                                                             |
| Largest span share      | No one span holds more than 40% of presentations                                                        |
| Near-duplicates         | No two metric answers are within 0.01 decades                                                           |
| Placement by tenth      | Each inner tenth of the ruler gets at least 3% of placed answers                                        |
| Placement per question  | Each question's placed position, across 400 seeds, covers at least 80% of the band                      |

It also reports the median distance of answers from the ruler's centre, and the share within one decade. Those are informational. Use them to judge whether a batch of new questions is pulling the mix toward or away from the centre.

## Agent instructions (copy into the agent's prompt)

> Add questions to the BullzEye bank following docs/adding-questions.md. Before adding anything, run `npm run questions:check` and note the thin decades and spans. Choose answers that fill thin decades and use spans from 2 to 6, varying them. Verify each fact against a primary or official source and record it. Never write `minExp` or `maxExp`; the ruler is placed automatically. Add entries to data/questions.json and data/answers.json. Then run `npm run questions:check` and `npm test`, and fix any failure by changing the answers or spans, not the thresholds. Then run `npm run calendar:extend`. Report the new ids, their decades and spans, and the checker output.

## Corrections made on 2026-12-24

These answers came from Wikidata and were wrong or out of date. The canon files under `data/canon` still hold the old values, so do not rebuild the bank from them without correcting these first.

| Question             | Now                  | Source                                                                      |
| -------------------- | -------------------- | --------------------------------------------------------------------------- |
| `speedcheetah`       | 104 km/h             | [Wikipedia: Cheetah](https://en.wikipedia.org/wiki/Cheetah)                 |
| `nflcapattstadium`   | 80,000               | [Wikipedia: AT&T Stadium](https://en.wikipedia.org/wiki/AT%26T_Stadium)     |
| `bbcapyankeestadium` | 46,537               | [Wikipedia: Yankee Stadium](https://en.wikipedia.org/wiki/Yankee_Stadium)   |
| `nbacaptdgarden`     | 19,156               | [Wikipedia: TD Garden](https://en.wikipedia.org/wiki/TD_Garden)             |
| `pop2india`          | 1,402,617,695 (2020) | [World Bank](https://data.worldbank.org/indicator/SP.POP.TOTL?locations=IN) |
| `popnigeria`         | 218,529,286 (2021)   | [World Bank](https://data.worldbank.org/indicator/SP.POP.TOTL?locations=NG) |
