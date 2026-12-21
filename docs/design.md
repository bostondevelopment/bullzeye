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

Colour meaning is fixed. Vermilion is always the player, teal is always the crowd, and ink is always the truth. Do not reuse them for anything else. Light is the default. Dark follows `prefers-color-scheme`, or `data-theme="dark"` on the root element.

Body text must reach 4.5:1 contrast in both themes.

## Type

- Display: Bricolage Grotesque. Headings use weight 700 to 800 and `wdth` 75 to 85.
- Numbers and labels: IBM Plex Mono, uppercase for eyebrows and tabs.
- Fonts load from Google Fonts. Fallbacks are listed in `tokens.css`.

## Layout

- One column, 640 px maximum, at least 16 px of gutter.
- No horizontal scroll at 360 px. Ruler labels must never clip.
- Cards have a 2 px radius, a 4 px ink top border and a 1 px rule border.

## The ruler

- Major ticks at each decade, with labels 1, 10, 100, 1k, 10k, 100k, 1M, 10M, 100M, 1B, 10B, 100B, 1T.
- Minor ticks at 2 to 9 inside each decade, like log paper.
- At most six decades per ruler, so labels fit on a 360 px screen.
- The true answer must sit between 15% and 85% of the ruler. The bank check enforces this.
- Tick positions use `left = pad + (100% - 2 * pad) * p` with `pad = 10px`, so they line up with the thumb centre.

## Motion

- One orchestrated moment: the bow draws and releases on reveal. The pins and crowd band then settle in.
- `prefers-reduced-motion` turns the bow scene into a still image.

## Accessibility

- The slider is a native `<input type="range">` with a descriptive `aria-label`.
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
    target.tsx         archery board: RevealTarget, DoneTarget
  screens/             one per phase; compose components, take plain props
    AskScreen.tsx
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
