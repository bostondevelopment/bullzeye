# Design rules

BullzEye is a lab notebook on log graph paper. The ruler is the hero. These rules keep the look and the code consistent. Tests in `tests/design/` enforce the ones that can be checked automatically.

## Colour

Every colour is a token in `src/styles/tokens.css`. Components and other stylesheets use `var(--token)`. Raw hex values outside `tokens.css` fail the test suite.

| Token         | Light     | Dark      | Meaning                |
| ------------- | --------- | --------- | ---------------------- |
| `--paper`     | `#edf2f6` | `#0b1520` | Page background        |
| `--surface`   | `#f9fbfc` | `#122130` | Cards, target board    |
| `--ink`       | `#0e1b2c` | `#e7eff6` | Text, truth, rules     |
| `--muted`     | `#52667a` | `#9db0c2` | Secondary text         |
| `--rule`      | `#c2cfdb` | `#2a3f54` | Grid lines, borders    |
| `--you`       | `#d4381c` | `#ff6b4a` | **The player**, always |
| `--crowd`     | `#0a7a84` | `#3cc0cb` | **The crowd**, always  |
| `--crowd-ink` | `#07646d` | `#6fd6de` | Crowd-coloured text    |

The target rings have their own tokens (`--ring-gold` to `--ring-mark`), sampled from the painted target and the same in both themes. Use them only on targets.

Colour meaning is fixed. Vermilion is always the player, teal is always the crowd, and ink is always the truth. Do not reuse them for anything else. Light is the default. Dark follows `prefers-color-scheme`, or `data-theme="dark"` on the root element.

Body text must reach 4.5:1 contrast in both themes.

## Type

- Display: Bricolage Grotesque. Headings use weight 700 to 800 and `wdth` 75 to 85.
- Numbers and labels: IBM Plex Mono, uppercase for eyebrows and tabs.
- Fonts load from Google Fonts. Fallbacks are listed in `tokens.css`.

## Layout

- One column, 720 px maximum, at least 16 px of gutter. The results use two columns, 1040 px together, from 900 px up.
- No horizontal scroll at 360 px. Ruler labels must never clip.
- Cards have a 2 px radius, a 4 px ink top border and a 1 px rule border.

## The ruler

- Log (every question today): major ticks at each decade, with labels 1, 10, 100, 1k, 10k, 100k, 1M, 10M, 100M, 1B, 10B, 100B, 1T, and minor ticks at 2 to 9 inside each decade, like log paper. At most six decades per ruler, so labels fit on a 360 px screen.
- Linear (schema-supported, unused so far): six major ticks at the five equal sections, no minor ticks.
- Log rulers are placed around the answer for each puzzle, so the answer lands at a seeded point anywhere from 5% to 95% of the ruler (`src/domain/ruler.ts`). Questions store only the ruler's width in decades (`span`); a linear question would give fixed `min`/`max` instead.
- Scoring never sees decades or a span directly: every ruler, whatever its scale or width, is read as a 0..1 position by `src/domain/scale.ts`, and the score depends only on how far the guess's position is from the answer's.
- Tick positions use `left = pad + (100% - 2 * pad) * p` with `pad = 14px`, so they line up with the thumb centre.

## Motion

- Bully's picture sits above the question for the whole round and is never rebuilt or moved within it. While the player answers he waits with his bow lowered: breathing, blinking, glancing at the target and the question. Waiting is drawn at half frame rate.
- One orchestrated moment: when the guess is locked in he raises the bow from that pose and shoots. The arrow lands after about 1.2 s and the numbers appear with it. He lowers the bow again for the next question.
- On a phone the picture, the question and the main button share one screen. The picture gives up height first; mirrored scenery fills its sides.
- The player never waits for it. Next is on screen and works throughout, and Skip or a tap on the picture shows the result at once.
- `prefers-reduced-motion` shows the settled result straight away, with no effects.

## The shot

`src/domain/placement.ts` decides where a guess lands. The arrow, the crowd ring, Bully's reaction, the caption, the screen-reader text and the results target all read from it.

| Ring           | Unrounded accuracy | Reaction | Caption                                  | Share square |
| -------------- | ------------------ | -------- | ---------------------------------------- | ------------ |
| Gold           | 90 to 100          | `inner`  | So close! (Bullseye! if it shows as 100) | green        |
| Red            | 80 to below 90     | `strong` | Nice shot                                | green        |
| Light blue     | 50 to below 80     | `outer`  | On the board                             | yellow       |
| Navy           | 20 to below 50     | `edge`   | A bit wide                               | orange       |
| White          | 10 to below 20     | `edge`   | Barely!                                  | red          |
| Off the target | below 10           | `miss`   | Whoops…                                  | red          |

- No answer before the time runs out scores 0 and is the biggest miss: the arrow goes up out of the picture and comes back down beside Bully (`Time’s up!`). An answer picked but not locked in is shot as it stands.
- An accuracy that shows as 100 lands on the exact centre and gets the `bull` reaction.
- Scores and share squares use the rounded accuracy. When rounding up crosses a ring (79.6 scores 80), the reveal says so in one line.
- The animation and its art are a separate download, fetched as soon as a question is up and only for the current theme. If any of it fails, or is still loading 1.2 s into the reveal, the plain target shows the same shot.
- The art comes from the approved `bully5` set. Change it there, then run `python3 -I scripts/artkit/export_production.py`. Do not edit `src/client/shot/art` or `rig.json` by hand.

## Sound

- `src/client/sound/cues.ts` says what each moment sounds like; the scene says when, through `onCue`. The hit is heard on the frame the arrow lands.
- The better the shot, the bigger the sound. Only a bullseye gets the rising tune and the bellow. A miss is funny, never a telling-off.
- Nothing is downloaded or played before the player's first tap, or at all with the sound off. A sound that fails is silent and never holds up play.
- Skip cuts to the landing. Reduced motion keeps the landing and Bully's reaction. The next question cuts off whatever is still ringing.
- On an iPhone, sound follows the silent switch and mixes with the player's own music.
- Every recording is CC0, kept with its credits in `scripts/sound/sources`. To change one, edit `scripts/sound/build-clips.py` and run it. Do not edit `src/client/sound/clips` by hand.
- Outside the shot there is a sound for locking in, for 10 seconds left, for each of the last five seconds, for time running out, and for the end of a round: great for the top two ratings, poor for the bottom one, fine for the rest. Seconds missed while the page was hidden are never caught up, and opening a finished round is silent.
- `#sound-lab`, on the dev server only, plays candidate recordings beside the current ones, and `/?mix` plays the real game with the picks made there. `build-clips.py --lab` cuts the candidates. Neither is in the production build. What was chosen is `PICKED` in that script.

## Results

- The score, target, share card and stats come first, then every question. From 900 px up the two stand side by side.
- Each question shows its number as on the target, the full text as asked in the current units, the points, Truth, You, the caption, the bar, the fun fact and the source. A fact or source that is not recorded is left out, never made up.
- Facts and sources arrive on the receipt, after a question is scored, and never with the puzzle. The receipt is saved, so a return visit has them too. A receipt saved before sources were sent may show none, or a name with no link.
- Sources are in `data/question-sources.json`, built from `data/drafts` and `data/canon` by `npm run questions:sources`. Source links open in a new tab.
- Today's daily results live at `#results`; everything else, practice included, is at the bare address. `state/useResultsUrl.ts` keeps the address and the screen in step.
- Coming back after finishing today's daily starts on the results. Without a finished daily, `#results` opens the front door, or the resume gate if a round is under way. Neither starts a clock.
- Back from the results reaches the front door, which offers the results and a practice round. Back from practice started on the results returns to them.

## Accessibility

- The slider is a native `<input type="range">` with a descriptive `aria-label`. A question opens with nothing picked: the handle waits hollow at the left end of the ruler, `aria-valuetext` says so, and Lock in is disabled. Dragging it, or pressing anywhere else on the ruler, picks a number; tapping the waiting handle does not.
- Every control has a visible 3 px focus ring.
- Focus moves to the new heading after each screen change.
- Status and error messages use `role="status"` or `role="alert"`.
- Toggle buttons report their state with `aria-pressed`.

## Copy

Short, direct, active voice. No emoji in the interface. Emoji appear only in the share card.

## Components

Structure:

```
src/client/
  App.tsx              shell: header, sub-line, meta line, screen switch
  components/          presentational; no fetching, no game rules
    chrome.tsx         PaperGrid, Logo, Segmented, Button, Card, StatusBar
    ruler.tsx          Axis, AskRuler, RevealRuler
    ShotScene.tsx      Bully's picture: loads, waits, shoots, skips, falls back
    target.tsx         targets drawn on their own: PlainTarget, DoneTarget
  shot/                Bully: rig, poses, timeline and art (loaded on demand)
  screens/             one per phase; compose components, take plain props
    AskScreen.tsx
    PlayScreen.tsx     one question: status, Bully's picture, then Ask or Reveal
    RevealScreen.tsx
    DoneScreen.tsx
  state/               pure reducer, selectors, progress store, the useGame hook
  api/                 the GameApi port and its transports
```

Rules:

1. Components take typed props and render. They do not call the API, read storage or hold game rules.
2. Game rules live in `state/reducer.ts` and `src/domain/`. Test them there.
3. Screens are chosen by `phase` in `App.tsx`. A screen never switches to another screen itself.
4. Any server data is shown through a selector (`state/selectors.ts`), never by reaching into the raw receipt in JSX.
5. Class names keep the existing vocabulary (`card`, `ruler`, `pin`, `trio`, `btn`, `modes`). New styles go in the matching stylesheet.
6. Use `var(--token)` for colour and spacing. Do not introduce a new colour outside `tokens.css`.
7. A new screen or component gets a short comment saying what it is for.
