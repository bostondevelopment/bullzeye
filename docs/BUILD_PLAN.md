# Half-Life: Build Plan

A daily estimation game. Every day brings five numeric questions, the same for everyone. You place a guess on a **logarithmic ruler**. Your score **halves for every x1.6 you are off**, and you earn a bonus for beating the crowd's median guess.

This document is the spec for Claude Code. A working single-file prototype is in `prototype/index.html`. It is the reference for behaviour, scoring and look. The goal of the next build is a maintainable project with real crowd data.

---

## 1. Goals

- **v1 (this plan):** a clean, deployable web app that reproduces the prototype, split into modules, with tests.
- **v2 (section 12):** a small backend that collects real guesses, so the crowd becomes real.

Non-goals for v1: accounts, leaderboards, an archive of past days, monetisation.

---

## 2. Game rules

1. **Daily puzzle.** Five questions chosen deterministically from the date (local date, `YYYY-MM-DD`). Everyone on the same date gets the same five, in the same order.
2. **Each question** has a numeric true answer, a unit, and a ruler span of 1 to 6 whole decades, placed around the answer for each puzzle.
3. **Guessing.** The player drags a slider (log-mapped) or types a number. Typed input accepts `1200`, `1,200`, `1.2k`, `3.5m`, `13.8b`, `1t`. Typed values past the ruler's end are scored as typed, up to `maxGuessOutsideRulerDecades` decades past either end; beyond that they are moved to the limit. The player is told either way.
4. **Lock in.** After locking, the reveal shows the truth, the player's guess, and the crowd median plus its middle 50% band, all on the same ruler. It also shows a one-line fact.
5. **Practice mode.** Random seed, unlimited rounds, never touches streak or best score.
6. **Streak.** Completing a daily puzzle on consecutive local dates increments the streak. Missing a day resets it to 1 on the next completion.
7. **Share card.** Spoiler-free text with the puzzle number, total score and per-question result squares (see section 5).

---

## 3. Scoring (exact formulas)

Score depends on where a guess lands **on the ruler**, not on the numbers themselves. Every ruler, linear or log, maps a value to a position `p` from 0 to 1 (`src/domain/scale.ts`); log does it by `log(value)`, linear directly. Let `truth` be the true answer, `guess` the player's value, `crowdMed` the crowd median, all mapped to positions `pT`, `pG`, `pC` on that question's ruler.

```
HALF = 0.2                         // fraction of the ruler's width that halves the score
d    = |pG - pT|
cd   = |pC - pT|
acc   = round(100 * 0.5 ^ (d / HALF))                         // 0..100
bonus = cd > 0 ? round(50 * clamp(1 - d / cd, 0, 1)) : 0      // 0..50
total = acc + bonus                                           // 0..150 per question
```

- Maximum per day: 5 x 150 = **750**.
- Reference values: an exact guess gives acc 100; landing a fifth of the ruler's width away gives 50; a tenth gives 71; half the ruler away gives 18.
- Every question today is a log ruler, so `d` and `cd` are each a log10 error divided by that question's span in decades — the same visual miss scores the same whether the span is 2 decades or 6, which was not true of the old decades-only formula.
- Guesses from the slider are rounded to **3 significant figures**. Typed guesses keep up to 6 significant figures so an exact answer can score a perfect 100.
- `scoringVersion: "normalized-v2"` is recorded on every new receipt and in `data/scoring.json`, so a receipt scored under the previous decades-only formula is never silently rescored.

**Ratings** by daily total: `>=650` Isotope grade, `>=500` Sharp, `>=350` Steady, `>=200` Warming up, otherwise Decayed.

---

## 4. Seeding and simulated crowd

All randomness comes from a seeded PRNG so results are reproducible.

- Hash a string with **xmur3** to get a 32-bit seed, then use **mulberry32** as the generator.
- **Question pick:** Fisher-Yates shuffle of the bank using seed `"pick|" + seedString`, take the first 5. For daily, `seedString` is the date key. For practice, it is a random string.
- **Crowd (v1 only, simulated):** for each question use seed `"crowd|" + seedString + "|" + q.id`:

  ```
  bias  = normal(rng) * (0.08 + 0.30 * q.hard)     // decades the median drifts from truth
  sigma = 0.18 + 0.35 * q.hard                     // spread in decades
  m     = log10(truth) + bias
  median = round3(10^m);  band = [10^(m - 0.6745*sigma), 10^(m + 0.6745*sigma)]
  ```

  `hard` is a per-question number from 0 to 1. The UI must label the crowd as **simulated** until v2 data replaces it.
- Puzzle number: days since **2026-12-16** (which is No. 1), computed from the date key in UTC to avoid DST drift.

---

## 5. Share card

```
Half-Life No. 12 · 412/750
🟩🟨🟧🟩🟥
◆◇◆◆◇ beat the crowd
Streak 3
```

- Squares by accuracy: `>=80` green, `>=50` yellow, `>=20` orange, else red.
- Diamond filled if the bonus was greater than 0, hollow otherwise.
- Copy button uses `navigator.clipboard.writeText` inside the click handler. If it fails, select the textarea text and tell the user to copy manually.

---

## 6. Question bank

`e0` and `e1` are the ruler exponents. `hard` is the crowd drift factor. Facts must be verified before shipping. Cite a source for each in code comments.

| id       | prompt                                                            | unit     | truth       | e0  | e1  | hard | fact                                                                                                              |
| -------- | ----------------------------------------------------------------- | -------- | ----------- | --- | --- | ---- | ----------------------------------------------------------------------------------------------------------------- |
| bones    | How many bones does an adult human have?                          | bones    | 206         | 1   | 4   | 0.30 | Babies are born with roughly 270 to 300 bones. Many fuse together as we grow.                                     |
| un       | How many member states does the United Nations have?              | states   | 193         | 0   | 4   | 0.25 | South Sudan joined in 2011 as the 193rd member.                                                                   |
| burj     | How tall is the Burj Khalifa, in metres?                          | m        | 828         | 1   | 5   | 0.50 | The tower has 163 floors above ground.                                                                            |
| everest  | How high is Mount Everest above sea level, in metres?             | m        | 8849        | 2   | 6   | 0.40 | China and Nepal jointly announced 8,848.86 m in 2020.                                                             |
| marathon | How long is a marathon, in metres?                                | m        | 42195       | 2   | 6   | 0.40 | The odd 195 m comes from the 1908 London Olympics course, which ran from Windsor Castle to the stadium.           |
| earth    | What is the average diameter of the Earth, in kilometres?         | km       | 12742       | 1   | 7   | 0.60 | Earth is about 42 km wider across the equator than from pole to pole.                                             |
| moon     | How far is the Moon from Earth on average, in kilometres?         | km       | 384400      | 3   | 8   | 0.50 | Light takes about 1.3 seconds to make the trip.                                                                   |
| light    | How fast does light travel in a vacuum, in kilometres per second? | km/s     | 299792      | 1   | 7   | 0.60 | Since 1983 the metre is defined from this speed: exactly 299,792,458 m/s.                                         |
| year     | How many seconds are in a 365-day year?                           | seconds  | 31536000    | 4   | 10  | 0.70 | A leap year adds another 86,400.                                                                                  |
| sun      | How far is the Earth from the Sun on average, in kilometres?      | km       | 149597871   | 5   | 10  | 0.60 | This distance is defined as one astronomical unit.                                                                |
| universe | How old is the universe, in years?                                | years    | 13800000000 | 6   | 12  | 0.65 | The estimate comes from the cosmic microwave background. It is 13.8 billion years, give or take about 20 million. |
| eiffel   | How many steps lead to the top of the Eiffel Tower?               | steps    | 1665        | 1   | 6   | 0.50 | The public stairs end at the second floor, 674 steps up. Lifts cover the rest.                                    |
| elements | How many elements are on the periodic table?                      | elements | 118         | 0   | 3   | 0.20 | The last four, 113, 115, 117 and 118, were officially named in 2016.                                              |

Store the bank as `src/data/questions.json`. Authoring rules for new questions:

- The answer must be stable (no population, prices, records that change).
- The answer must be a single number with an agreed definition. Put the definition in the prompt.
- Each question stores only its span (`span`, 1 to 6 decades). The ruler is placed around the answer per puzzle, with the answer between `truthMinFraction` and `truthMaxFraction` of its width. Keep spans to 6 decades or fewer so tick labels fit on a 360 px screen.
- Target 60+ questions before launch so repeats are rare. Avoid two questions in the bank with near-identical answers.

---

## 7. UI and design spec

**Direction:** a lab notebook on log graph paper. The ruler is the hero.

- **Background:** faint vertical lines at log-spaced positions (x = 320 * log10(k), k = 1 to 9, repeating every 320 px), drawn with an inline SVG pattern that uses the `--rule` colour token.
- **Type:** display face _Bricolage Grotesque_ (variable, use `wdth` 75 to 85 for headings, weight 700 to 800). Numbers and labels in _IBM Plex Mono_. Load both from Google Fonts. Fallbacks: `Arial Narrow`, `system-ui` and `ui-monospace`.
- **Colour tokens (light):** paper `#EDF2F6`, surface `#F9FBFC`, ink `#0E1B2C`, muted `#52667A`, rule `#C2CFDB`, you `#D4381C`, crowd `#0A7A84`.
- **Colour tokens (dark):** paper `#0B1520`, surface `#122130`, ink `#E7EFF6`, muted `#9DB0C2`, rule `#2A3F54`, you `#FF6B4A`, crowd `#3CC0CB`. Support `prefers-color-scheme` plus an explicit `data-theme` attribute. Define the light palette in bare `:root` first.
- **Colour meaning:** vermilion is always the player, teal is always the crowd, ink is always the truth. Do not reuse them for anything else.
- **Layout:** single column, max width 640 px, side gutter at least 16 px, no horizontal scroll at 360 px.
- **Card:** square-ish (2 px radius), 4 px ink top border, 1 px rule border.
- **Ruler:**
  - Major ticks at each decade with labels `1, 10, 100, 1k, 10k, 100k, 1M, 10M, 100M, 1B, 10B, 100B, 1T`.
  - Minor ticks at 2 to 9 inside each decade, like log paper.
  - Slider thumb is a vertical cursor (20 x 34 px) in the player colour. Tick positions must align with the thumb centre: `left = pad + (100% - 2*pad) * p` with `pad = 10px`.
  - Reveal mode adds: a truth pin (ink) with chip at the top, a player pin (vermilion) with chip on a second row and a dot at the base, the crowd band (teal box with a median tick) and a "Crowd N" label underneath. Chips near either edge align to that edge instead of centring.
- **Motion:** one orchestrated moment only. On reveal the pins drop in and the crowd band grows. Respect `prefers-reduced-motion`.
- **Readout:** live large mono number in the player colour, with a "approx X million/billion/trillion" line for values from 1e6 up.
- **Copy:** short, direct, active voice. No emoji in the UI chrome (only in the share card).

### Accessibility

- The slider is a native `<input type="range">` (0 to 1000, step 1) with a descriptive `aria-label` and `aria-valuetext`.
- Visible focus ring on all controls (3 px teal outline).
- Move focus to the new heading after each screen change.
- Status and error messages use `role="status"`.
- Contrast: body text at least 4.5:1 in both themes.

---

## 8. State, persistence and screens

**Screens:** Ask, Reveal, Done. The mode toggle (Daily or Practice) is always visible.

**State:** `{ mode, seed, questions[5], guesses[], t, override, last, phase }` where `phase` is `ask`, `reveal` or `done`.

**localStorage** key `halflife:v1`, wrapped in try/catch (the game must work with storage unavailable):

```json
{
  "stats": { "streak": 0, "best": 0, "played": 0, "last": "2026-12-16" },
  "days": { "2026-12-16": { "guesses": [206, 118, 5000000, 1.5e8, 4e5], "done": true } }
}
```

- Save the guesses after every locked question so a refresh does not lose progress.
- When the fifth guess is locked, finalise exactly once: update streak, best, played and set `done`.
- The streak shown is the stored streak only if `last` is today or yesterday, otherwise 0.
- Practice mode never writes to storage.
- Reloading mid-day shows the finished results if the day is complete.

---

## 9. Suggested project structure

Use **Vite + TypeScript**, no UI framework needed (vanilla DOM is fine and keeps the bundle tiny). Preact is acceptable if you prefer components.

```
half-life/
├─ index.html
├─ src/
│  ├─ main.ts               // boot, mode toggle
│  ├─ game/
│  │  ├─ rng.ts             // xmur3, mulberry32, normal
│  │  ├─ pick.ts            // seeded question selection
│  │  ├─ crowd.ts           // simulated crowd (v1), pluggable CrowdSource interface
│  │  ├─ score.ts           // acc, bonus, rating
│  │  ├─ format.ts          // fmt, words, tickLabel, parseNum, verdict
│  │  └─ state.ts           // state machine, locking, streak logic
│  ├─ storage.ts            // safe localStorage wrapper
│  ├─ share.ts              // share card text, clipboard
│  ├─ views/                // ask.ts, reveal.ts, done.ts, ruler.ts
│  ├─ data/questions.json
│  └─ styles/               // tokens.css, base.css, ruler.css, views.css
├─ tests/
│  ├─ score.test.ts
│  ├─ format.test.ts
│  ├─ seed.test.ts
│  └─ streak.test.ts
├─ prototype/index.html     // reference implementation
└─ BUILD_PLAN.md
```

Define `interface CrowdSource { get(q, seed): Promise<{ median:number; lo:number; hi:number; n?:number }> }` so v2 can swap the simulated crowd for real data without touching the views.

---

## 10. Build steps for Claude Code

1. Scaffold Vite + TypeScript. Add Vitest.
2. Port the pure logic first (`rng`, `pick`, `crowd`, `score`, `format`, `state`) and write the tests in section 11 before any UI.
3. Move the question bank into `questions.json` and validate it on load (see checks in section 11).
4. Port the styles into token-based CSS files. Keep the three-theme structure from section 7.
5. Build the ruler as a reusable function that renders both ask and reveal modes.
6. Build the three views and wire the state machine.
7. Add storage, streak finalisation and the share card.
8. Run the acceptance checklist (section 13). Test on a 360 px wide viewport and in both themes.
9. Build and deploy as a static site (Vercel, Netlify or Cloudflare Pages). Add Open Graph tags and a thumbnail.

---

## 11. Tests

**Unit**

- `score`: exact guess = 100 acc; x1.585 off = 50; x10 off = 3; 10% off = 87; bonus is 0 when the guess is worse than the crowd; bonus is 50 on an exact guess when `ce > 0`; bonus is 0 when `ce = 0`.
- `parseNum`: `1.2k` = 1200, `13.8b` = 1.38e10, `1,200` = 1200, `abc` = null, `0` rejected.
- `words`: `13800000000` gives "approx 13.8 billion", `31536000` gives "approx 31.5 million", `500` gives empty string. Trailing-zero trimming must not corrupt whole numbers such as 100.
- `verdict`: within 0.5% is "Spot on."; under x1.2 shows a percentage; otherwise shows a multiple with one decimal.
- `seed`: the same seed always gives the same five questions and the same crowd numbers; different dates give different sets.
- `streak`: consecutive days increment; a gap resets to 1; completing the same day twice does not double-count; practice never changes stats.
- `puzzleNo`: 2026-12-16 = 1, 2026-12-17 = 2, and no off-by-one across DST changes.

**Data validation (runs on every build)**

- Every span is 1 to 6 decades.
- Placed rulers keep the truth between `truthMinFraction` and `truthMaxFraction` of the ruler length (not dead centre, not at an edge).
- Unique ids; every question has a non-empty `fact`.

**Manual / browser**

- Keyboard-only play works end to end.
- No horizontal scroll at 360 px. Labels never clip off-screen.
- Storage disabled (private mode): game still plays.

---

## 12. v2: real crowd data

**Backend:** one small serverless API plus a database (for example Cloudflare Workers + D1, or Vercel + Postgres).

- `POST /api/guess` with `{ date, questionId, guess, clientId }`. `clientId` is a random UUID kept in localStorage. Enforce one guess per `clientId` per question per date. Reject values that are not positive finite numbers.
- `GET /api/crowd?date=...` returns, per question, `{ n, median, p25, p75 }` computed on the **log10** of the guesses. Only return it after the caller has submitted their own guess for that question.
- Use the simulated crowd as the fallback whenever `n < 30`, and show "Simulated crowd" or "N players" accordingly.
- Basic abuse control: rate limit per IP, discard guesses outside the ruler range by more than 100x.
- Nice additions once real data exists: a histogram of all guesses on the reveal ruler, a percentile line ("closer than 73% of players"), and an archive of past days.

---

## 13. Acceptance checklist

- [ ] The same date gives the same five questions and the same simulated crowd on any device.
- [ ] Slider, typed input and keyboard arrows all update the same readout.
- [ ] Reveal shows truth, guess, crowd median and band on one ruler with no overlapping or clipped labels at 360 px.
- [ ] Scores match the reference values in section 3.
- [ ] Refreshing mid-game keeps progress; refreshing after completion shows results.
- [ ] Streak and best score update exactly once per completed daily puzzle.
- [ ] Share card copies correctly, with a visible fallback when the clipboard is blocked.
- [ ] Light and dark themes both pass contrast checks.
- [ ] `prefers-reduced-motion` disables the reveal animation.
- [ ] Works with localStorage unavailable.
- [ ] The crowd is clearly labelled simulated until v2 is live.
