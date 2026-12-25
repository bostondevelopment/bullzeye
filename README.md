# BullzEye

A daily estimation game. Five questions a day, each answered on a logarithmic ruler. Your score halves for every 1.6 times you miss, and you earn a bonus for beating the crowd's median.

## Run it locally

You need Node 22 (see `.nvmrc`; Node 20.19 or newer also works).

```bash
npm install
npm run dev
```

Open http://localhost:5173. Edits to components, styles, server code and `data/*.json` reload in the browser without a restart.

## Scripts

| Script                 | What it does                                                               |
| ---------------------- | -------------------------------------------------------------------------- |
| `npm run dev`          | Dev server with hot reload. The API runs over HTTP at `/api/v1`.           |
| `npm run build`        | Typecheck and production build into `dist/`                                |
| `npm run preview`      | Serve the production build locally                                         |
| `npm test`             | Unit, contract and design-rule tests                                       |
| `npm run typecheck`    | TypeScript, strict mode                                                    |
| `npm run lint`         | Biome lint and format check                                                |
| `npm run format`       | Biome: apply formatting and safe fixes                                     |
| `npm run check`        | Lint, typecheck and tests. Run this before a commit.                       |
| `npm run api:examples` | Regenerate `docs/api/examples/` from the live handler                      |
| `npm run e2e`          | Browser end-to-end tests against the production build (desktop and 360 px) |
| `npm run e2e:ui`       | The same tests in Playwright's interactive runner                          |
| `npm run e2e:install`  | One-time: install the Chromium browser for the e2e tests                   |
| `npm run verify`       | `check` and `e2e` together, the same gate CI applies                       |

## Browser tests

The end-to-end suite (`tests/e2e/`, Playwright) plays the real game in Chromium, against the production build. Run `npm run e2e:install` once, then `npm run e2e`.

The suite covers the shot (every ring and reaction, skipping, reduced motion, themes, missing art), daily and practice play, guessing by slider, keyboard and typing, unit conversion, persistence across reloads, the 360 px layout, and axe accessibility checks on each screen. It pins the clock to 20 December 2026 and blocks external fonts, so runs are repeatable.

Write a new browser test when a flow crosses screens or reaches the saved state. Put logic that needs no browser in a unit test.

## Project layout

```
data/                    the three banks, the single source of game content
  questions.json         what players see: prompts, units, rulers, difficulty
  answers.json           the answer key: truths and facts (server-only)
  holidays.json          questions held for holidays
  scoring.json           the score bank: rules, ratings, share squares, crowd model
src/
  contracts/             zod schemas for the banks and the API. The single source of shape.
  domain/                pure game logic: scoring, crowd, units, formatting, dates
  server/                the mock backend: loads banks, builds puzzles, scores guesses, routes
  client/                the Preact app
    api/                 the GameApi port and its HTTP and in-page transports
    state/               pure reducer, selectors, progress store, useGame hook
    components/          presentational components
    shot/                the animated reveal and its art, loaded on demand
    screens/             Ask, Reveal and Done
  styles/                design tokens and stylesheets
scripts/                 Vite dev API bridge, example generator
tests/                   domain, server, client and design tests
docs/
  api.md                 the API contract
  design.md              design rules
  api/examples/          real request and response examples
  BUILD_PLAN.md          the original product spec
reference/               the original single-file prototype, kept for behaviour reference
```

## Adding a question

1. Add an entry to `data/questions.json`, with a `category` (listed in `src/contracts/banks.ts`) and a `metric` presentation. Add a `us` presentation with `fromMetric` if it has a US version.
2. Add the answer to `data/answers.json` with the same `id`. The US truth must equal the metric truth times `fromMetric`, within 1%.
3. Run `npm test`. The bank checks reject a missing answer, a ruler wider than six decades, or inconsistent US values. Rulers are placed per puzzle, so the answer always sits inside its ruler.

Facts must be verified before publishing. Cite a source in the commit message.

## Deploy

`.github/workflows/pages.yml` runs on every push and pull request:

1. **check**: lint, typecheck and unit tests.
2. **e2e**: the browser suite against the production build. A failed run uploads the Playwright report and traces as artifacts.
3. **deploy** (pushes to `main` only, after 1 and 2 both pass): publishes `dist/` to GitHub Pages at https://bostondevelopment.github.io/bullzeye/. The static build runs the API in the page.

A change that fails any job does not reach the live site.

## Documentation

- [API v1](docs/api.md)
- [Design rules](docs/design.md)
- [Original product spec](docs/BUILD_PLAN.md)
- [Marketing strategy and research](docs/marketing/README.md)
