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

| Script                 | What it does                                                     |
| ---------------------- | ---------------------------------------------------------------- |
| `npm run dev`          | Dev server with hot reload. The API runs over HTTP at `/api/v1`. |
| `npm run build`        | Typecheck and production build into `dist/`                      |
| `npm run preview`      | Serve the production build locally                               |
| `npm test`             | Unit, contract and design-rule tests                             |
| `npm run typecheck`    | TypeScript, strict mode                                          |
| `npm run lint`         | Biome lint and format check                                      |
| `npm run format`       | Biome: apply formatting and safe fixes                           |
| `npm run check`        | Lint, typecheck and tests. Run this before a commit.             |
| `npm run api:examples` | Regenerate `docs/api/examples/` from the live handler            |

## Project layout

```
data/                    the three banks, the single source of game content
  questions.json         what players see: prompts, units, rulers, difficulty
  answers.json           the answer key: truths and facts (server-only)
  scoring.json           the score bank: rules, ratings, share squares, crowd model
src/
  contracts/             zod schemas for the banks and the API. The single source of shape.
  domain/                pure game logic: scoring, crowd, units, formatting, dates
  server/                the mock backend: loads banks, builds puzzles, scores guesses, routes
  client/                the Preact app
    api/                 the GameApi port and its HTTP and in-page transports
    state/               pure reducer, selectors, progress store, useGame hook
    components/          presentational components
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

1. Add an entry to `data/questions.json`, with a `metric` presentation. Add a `us` presentation with `fromMetric` if it has a US version.
2. Add the answer to `data/answers.json` with the same `id`. The US truth must equal the metric truth times `fromMetric`, within 1%.
3. Run `npm test`. The bank checks reject a truth outside its ruler, one that is not 15 to 85% along the ruler, a missing answer, or inconsistent US values.

Facts must be verified before publishing. Cite a source in the commit message.

## Deploy

Pushing to `main` runs `.github/workflows/pages.yml`. It runs `npm run check` and `npm run build`, then publishes `dist/` to GitHub Pages at https://bostondevelopment.github.io/bullzeye/. The static build runs the API in the page.

## Documentation

- [API v1](docs/api.md)
- [Design rules](docs/design.md)
- [Original product spec](docs/BUILD_PLAN.md)
