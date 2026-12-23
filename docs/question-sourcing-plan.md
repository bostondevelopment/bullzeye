# Question and answer sourcing plan

Status: Phase 1 (schema) and a first slice of Phase 2–3 (adapter + pilot) are built. See "Progress" below.

Goal: a question bank that grows from 24 to thousands of numeric questions. Every number keeps where it came from, how it was stored at the source, and how we normalized it. Each question carries as many tags as it has topics, places, people, and eras.

Source attribution is recorded in the data but not shown to players for now. The structure supports showing it later.

## Progress (2026-12-21)

What's built and tested, under `scripts/pipeline/` and `src/contracts/canon.ts`:

- **The canon schema** (section 3/4 below), as zod types, with `checkCanon` enforcing every cross-reference,
  uniqueness, and the "verified needs a corroborated answer" rule. 11 unit tests in `tests/pipeline/canon.test.ts`.
- **File loaders** (`scripts/pipeline/lib/files.ts`): JSONL and CSV read/write, with per-line error messages.
- **A working Wikidata adapter** (`scripts/pipeline/adapters/wikidata.ts`, `lib/raw.ts`): fetches are saved to
  `raw/` with a manifest row; SPARQL and per-entity (`Special:EntityData`) fetches are both supported.
- **Two pilot slices harvested live and verified**, not fabricated:
  - **Mountains**: the 14 eight-thousanders, elevation (P2044), confirmed per-entity in metres.
  - **Country population**: Japan, UK, Brazil, Nigeria, Egypt (P1082), with the `asOf` date read from each
    statement's point-in-time qualifier.
  - 19 questions total, all `status: verified`, in `data/canon/question.jsonl`.
- **A real mistake worth keeping**: the first attempt at the mountain QIDs was typed from memory, and two
  of them were wrong (one resolved to an unrelated item, two had no elevation statement at all). The fix
  was to resolve every QID with Wikidata's `wbsearchentities` API immediately before use, never from
  memory. Recorded as a comment in `scripts/pipeline/build/harvest-mountains.ts`.
- **A real SPARQL finding**: filtering `wdt:P2044` by a plain numeric range mixed metres and feet (Wikidata
  does not auto-convert `wdt:` values), and joining to the statement's unit node in SPARQL timed out twice.
  The working fix confirms each candidate's unit with a separate per-entity fetch instead.
- **Export to the shipped bank shape** (`scripts/pipeline/build/export-bank.ts`): writes to
  `data/canon/preview/`, not to the live `data/questions.json` / `data/answers.json`, because this repo's
  working tree already had in-progress edits to those files. The preview output was validated against the
  live `QuestionBankSchema` / `AnswerBankSchema` and `checkConsistency` and passed.
- **`npm run check` (lint, typecheck, 195 tests) passes** with all of the above added.

## Progress (2026-12-22)

All five pilot topics are now harvested and merged into the live bank:

- **Olympics** (`harvest-olympics.ts`): athletes per Games, 2008–2024, via P1132. Real finding: P1132 is
  overloaded on Olympic Games items — it stores both athlete counts and national-delegation counts, told
  apart only by a P11279 qualifier whose own value QID was inconsistent across editions. Fixed by checking
  the qualifier per claim, never trusting claim order.
- **Baseball stadiums** (`harvest-baseball-stadiums.ts`): seating capacity of 5 MLB ballparks via P1083.
  Clean — no bugs found, just an explicit QID disambiguation (current vs. demolished Yankee Stadium).
- **Music/Grammys — deliberately not shipped.** P166 ("award received") undercounts real Grammy win totals
  badly (checked against three well-documented artists: Wikidata gave 5/12/0 against public totals of
  roughly 28/35/27). Stored as `status: disputed` observations in canon — visible, not hidden, excluded from
  the shipped bank by `checkCanon`'s own rule that a `verified` question needs a `corroborated` answer. No
  number was invented to fill the gap. See "Scaling plan" below for how this category actually gets solved.
- **Merged into the live bank**: 28 of 29 pipeline questions landed in `data/questions.json` /
  `data/answers.json` (the 29th, a mountain re-add of Everest, was correctly skipped — the original 24-
  question bank already has an `everest` entry). Live bank is now 51 questions, re-validated against the
  live `QuestionBankSchema` / `AnswerBankSchema` and `checkConsistency` after merge.
- **A `short` field was added to `CanonQuestionSchema`.** The first export derived the bank's display label
  by stripping an id prefix and title-casing the rest — it mangled `oly-2024` into "Oly 2024" and
  `Gasherbrum II` into "Gasherbrum Ii". Fixed by setting `short` explicitly from the real subject label at
  build time instead of reverse-engineering it from the id.

---

## 0. Licensing, corrected

Earlier notes said Wikipedia needs no licence. That is not quite right, and it changes how we store things:

- **Facts are not copyrightable.** A number like "Mount Everest is 8,849 m" can be used from any source.
- **Wikipedia's text is CC BY-SA 4.0.** Copying or closely paraphrasing its wording needs attribution and share-alike. Using Wikipedia to find a fact, then citing the underlying source, avoids that.
- **Wikidata's structured data is CC0.** No attribution needed, but we still record the Wikidata item and statement IDs.
- **Some sources restrict scraping or reuse.** See section 2.

Design consequence: every observation stores its source and licence, so attribution can be produced later without re-harvesting.

---

## 1. Principles

1. **Keep the source's own form.** Store the raw payload, and the value as written ("8,848.86 m", "2:01:09"). Normalize into a separate field.
2. **Normalize once, in one place.** A unit registry and one set of measure definitions. Adapters map into them; nothing else does conversions.
3. **Every fact has provenance.** Source, locator (page, table row, statement ID), retrieval date, licence.
4. **Time is a first-class field.** Populations, records and heights change. Every observation has a date or period.
5. **Entities are identified by IDs, not names.** Wikidata QIDs where they exist; our own IDs otherwise, with external IDs stored alongside.
6. **Questions point at facts.** A question references observation IDs. It never holds a copy of a value.
7. **The shipped bank is a generated projection.** `data/questions.json`, `data/answers.json` and the new `data/sources.json` are built from the canonical files in `data/canon/`, validated by zod, and remain the only inputs the game reads.

---

## 2. Sources and how we access them

Access method, licence status, and whether the data is safe to automate. "Check" means the terms were not found and must be read before any automated pull.

### 2.1 Core, open

| Source                           | What it gives us                                                                                                                     | How we access it                                                                                                                                              | Licence                                                                                                                                                          | Notes                                                                                                                                                                     |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Wikidata**                     | Items (people, places, mountains, buildings, animals, awards, teams, events) and statements with qualifiers and dates                | SPARQL at `query.wikidata.org/sparql` for targeted queries; JSON dumps (`dumps.wikimedia.org/wikidatawiki/entities/`) for bulk; incremental dumps for updates | CC0                                                                                                                                                              | Send a descriptive User-Agent. Respect rate limits and timeouts. The query service is moving to a new backend in 2026–2027, so queries may need edits. Pin the dump date. |
| **Wikipedia** (lists and tables) | Guinness World Records lists, Olympic records and medal tables, Grammy and Emmy winner lists, sports records, NCAA records summaries | MediaWiki action API (`action=parse` with `prop=wikitext` or `prop=text`, `section=` for one section); full dumps (`dumps.wikimedia.org/enwiki/`) for bulk    | CC BY-SA 4.0 for text                                                                                                                                            | Facts are usable. Cite the article and the source it cites. Do not copy prose. Use a wikitext parser (see section 3) rather than regex.                                   |
| **Retrosheet**                   | Baseball game logs, play-by-play, park data, team and player history                                                                 | Downloads at `retrosheet.org/gamelogs` and CSV downloads                                                                                                      | Own notice: free to use, copyright retained; required credit line "The information used here was obtained free of charge from and is copyrighted by Retrosheet." | Keep the credit string with each record. Check before any commercial product.                                                                                             |
| **Baseball Databank / Lahman**   | Player, team, season and award tables for baseball                                                                                   | Downloaded CSV/SQL packages                                                                                                                                   | CC BY-SA 3.0 (Databank); Lahman copyright notice                                                                                                                 | Share-alike applies if we redistribute the tables. Our bank ships derived questions, not tables, so check how that is treated before shipping.                            |
| **World Bank Open Data**         | Population, GDP and other country indicators by year                                                                                 | API (`api.worldbank.org/v2`), JSON or CSV                                                                                                                     | CC BY 4.0 default; some indicators have third-party terms in their metadata                                                                                      | Read the indicator's metadata for each series. Attribute.                                                                                                                 |
| **Our World in Data**            | Cross-country series compiled from primary sources                                                                                   | CSV downloads per chart                                                                                                                                       | Charts CC BY; data follows each original provider                                                                                                                | Use it to cross-check. Record the original provider as the source, not OWID.                                                                                              |

### 2.2 Official sources, check terms first

| Source                                                              | What it gives us                         | Access                                                           | Status                                                                                                                                       |
| ------------------------------------------------------------------- | ---------------------------------------- | ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| **Grammy Awards** (grammy.com winners and nominees lists, per year) | Every category winner and nominee        | Pages per ceremony                                               | Terms not checked. Winners are a fact list, but confirm the site allows automated retrieval. Wikipedia's Grammy list pages are the fallback. |
| **US Census Bureau**                                                | Population, housing, geography           | Census API at `api.census.gov`                                   | Expected public domain (federal work). Not verified. Check before first use.                                                                 |
| **USGS / NOAA**                                                     | Elevations, earthquakes, climate records | Official APIs and download pages                                 | Not yet checked. Usually public domain for federal data; confirm per dataset.                                                                |
| **National sports league stats** (MLB, NBA, NFL, NHL, etc.)         | Season and career stats                  | Official APIs are limited; some league pages are the only source | Not checked. Use Wikipedia and Wikidata for records until terms are read.                                                                    |

### 2.3 Restricted or unclear, do not automate without permission

| Source                                                                                         | Why it is restricted                                                                                                                                                             | What we do instead                                                                                                           |
| ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| **Sports-Reference** (Baseball-Reference, Pro-Football-Reference, Basketball-Reference, FBref) | Its data-use page says spidering violates its terms, and that tools built on its data and generative-AI training need permission. Its FBref site lost Opta data after a dispute. | Use Retrosheet and Lahman for baseball. Use Wikipedia and Wikidata for other sports. Ask before any Sports-Reference pull.   |
| **Olympedia**                                                                                  | No terms found. Several third-party scrapers exist, which does not mean they are permitted.                                                                                      | Use Wikipedia's Olympic pages and Wikidata for Olympic records. Ask Olympedia's maintainers about bulk use if we need depth. |
| **Guinness World Records** (own site)                                                          | Content is © GWR. The licence is non-transferable and revocable.                                                                                                                 | Use Wikipedia's "List of Guinness World Records" pages and the record's own cited source.                                    |
| **NCAA.com**                                                                                   | No official API. Third-party wrappers scrape the site.                                                                                                                           | Use Wikipedia's NCAA pages and school records pages. Check terms before using NCAA.com directly.                             |
| **IOC / olympics.com**                                                                         | Terms prohibit copying without written permission.                                                                                                                               | Do not use.                                                                                                                  |

### 2.4 Sports data aggregators and datasets

Checked on 2026-12-21 from the project pages and their repositories.

| Source                                                                                                                                             | What it is                                                                                                                                                   | Licence and terms                                                                                                                                                                                                                                                                                                           | Use for us                                                                                                                                                                  | Caveats                                                                                                                                                                     |
| -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **SportsDataverse data releases** (`github.com/sportsdataverse/sportsdataverse-data`, GitHub release assets)                                       | Pre-built, cleaned season datasets: play-by-play, box scores, schedules, rosters, across NFL, NBA, WNBA, MLB, NHL, college football and basketball, and more | The compilation is **CC BY 4.0**. Credit line: "Data: SportsDataverse (sportsdataverse.org), CC BY 4.0". Upstream provider terms apply separately (ESPN, NBA, NCAA, MLB, NFL and others). Private, academic and noncommercial publishing is allowed. Commercial use is for us to decide. Source: `DATA-USE.md` in the repo. | **Best starting point for sports tables.** Read the release assets, not websites. Each asset is replaced when a season is rebuilt, so we record its update time and digest. | Most data starts upstream, so we store the upstream provider as the real source and SportsDataverse as the route. Betting lines and team logos are excluded from the grant. |
| **SportsDataverse packages** (`hoopR`, `cfbfastR`, `baseballr`, `wehoop`, `fastRhockey`, `sportsdataverse-py`, `sportsdataverse` on npm for plots) | Loaders that download the release assets, or call upstream APIs directly                                                                                     | Code is mostly **MIT**. The data terms are as above.                                                                                                                                                                                                                                                                        | Use only as a reference for parsing and column names. Our pipeline calls the release assets directly, so we need no R or Python.                                            | `cfbfastR` loaders that hit the College Football Data API need an API key. `baseballr` pulls from MLB and Baseball Savant, whose terms we have not checked.                 |
| **SportsDataverse Transfermarkt data** (loaded by `sportsdataverse-py`)                                                                            | Soccer transfers and player data                                                                                                                             | The package notes say it is a **CC0** dataset                                                                                                                                                                                                                                                                               | Candidate for soccer transfer questions, if the CC0 claim holds for the file we use                                                                                         | Confirm the licence on the source dataset itself, not only the package README.                                                                                              |
| **TheSportsDB** (`thesportsdb.com`)                                                                                                                | Crowd-edited sports database: leagues, teams, players, venues, honours, events, with a free JSON API                                                         | The site says it is free at point of access, with a paid premium tier for higher limits and a V2 API. Its terms page did not load when checked, so the data licence is **unverified**.                                                                                                                                      | Good for team and venue facts, honours and artwork metadata                                                                                                                 | **Crowd-edited**, so every value needs a second source before it ships. Limits on the free tier are not stated on the page we read.                                         |
| **QASports2 / qasports-dataset-scripts** (`github.com/leomaurodesenv/qasports-dataset-scripts`, dataset on Hugging Face)                           | A sports question-answering dataset built by a crawler, with scripts                                                                                         | Code is **MIT**. The dataset's own licence and the origin of its text are not stated in the README.                                                                                                                                                                                                                         | Idea source for question wording only. Not a fact source.                                                                                                                   | Its answers come from crawled pages, so they are secondary. Do not use its answers without tracing them to a primary source.                                                |
| **ESPN's public site API** (undocumented endpoints behind espn.com)                                                                                | Scores, schedules, team and player stats                                                                                                                     | No published terms for this API. Third-party guides describe it as undocumented, unsupported, and changeable at any time, and say heavy automated use may breach ESPN's terms.                                                                                                                                              | Do not call it directly. Use SportsDataverse's release assets, which handle the upstream terms in one place.                                                                | ESPN's own Data Policy is the governing text and was not read.                                                                                                              |
| **Retrosheet, Lahman / Baseball Databank**                                                                                                         | Baseball history (see 2.1)                                                                                                                                   | As in 2.1                                                                                                                                                                                                                                                                                                                   | Baseball pilot                                                                                                                                                              | Share-alike on the Databank tables                                                                                                                                          |

Design consequences of this section:

- **Record the route and the origin separately.** An observation from a SportsDataverse release that came from ESPN keeps `source_id` = ESPN and `via` = SportsDataverse release. The attribution we eventually show then names both.
- **Pin the release.** Store each release asset's update time and digest in `raw/manifest.csv`, because assets are replaced when seasons are rebuilt.
- **Treat crowd and crawled sources as leads.** TheSportsDB and QASports values are candidates until a primary or official source confirms them.

---

## 3. Tooling

Recommendation: TypeScript, in the existing repo. The repo already runs TypeScript with `tsx` (`scripts/generate-api-examples.ts`), uses Node 20+, and has zod. One language means the pipeline and the game share the same schemas, with no second validator to keep in sync. Python would only earn its place for one job, the wikitext parser, and a JS equivalent exists (see below), so I do not see a real reason to add it.

| Job                                           | Tool                                                                                                   | Why                                                                                                           |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| HTTP fetch with retries, rate limits, caching | Node's built-in `fetch` with a small per-source rate limiter and retry loop                            | No dependency; explicit timeouts and User-Agent                                                               |
| Wikidata queries                              | `fetch` POST to `query.wikidata.org/sparql`                                                            | Plain HTTP keeps the User-Agent explicit                                                                      |
| Wikidata bulk                                 | `stream-json` (npm) over the gzipped dump                                                              | The dump is one large JSON array; stream it, never load it whole. Not needed for the pilot, which uses SPARQL |
| Wikipedia wikitext                            | `wikiparser` or `parse-wikitext` (npm); or the action API's `prop=text` with `cheerio` for HTML tables | Keeps templates and refs. Confirm the library handles our pages before adopting it                            |
| HTML tables                                   | `cheerio`                                                                                              | Plain DOM-style selection for simple list tables                                                              |
| Units                                         | A small unit table in `src/domain/units.ts`-style code, checked by tests                               | We need about 20 units; a library is not worth it                                                             |
| Storage                                       | **JSONL and CSV files** under `data/` and `raw/` (see section 4)                                       | No database. Files are diffable, readable, and easy to repair                                                 |
| Validation                                    | Existing zod schemas, extended in `src/contracts/`; the pipeline and the game use the same ones        | One authority for shape                                                                                       |
| Export                                        | A build script writes `data/questions.json`, `data/answers.json`, `data/sources.json`                  | The only step that touches the shipped bank                                                                   |
| Tests                                         | `vitest` (already in the repo) with recorded fixtures for each adapter                                 | Adapters are the fragile part; fixtures catch layout changes                                                  |

Trade-off to accept: with no database there is no SQL. Joins are done in code, by loading a JSONL table into a `Map` keyed by ID. At the scale we plan (tens of thousands of observations), that is fast and simple. If it stops being fast enough, the files stay the source of truth and we can add an index later.

Layout (inside the existing repo):

```
scripts/pipeline/
  fetch/        one module per source: download raw payloads
  adapters/     one module per source: raw -> staged rows
  normalize/    units, measures, entity resolution
  canon/        write staged rows into the canonical JSONL tables
  build/        export the shipped bank
raw/            raw payloads by source and date (gitignored)
data/canon/     canonical JSONL tables (committed when small, else gitignored)
```

---

## 4. Storage layers

Four layers. Each one is a different shape of the same data. Data moves down only through a named step.

### L0. Raw

Exactly what the source returned. Never edited.

- Path: `raw/<source>/<YYYY-MM-DD>/<name>.<ext>` (JSON, HTML, wikitext, CSV).
- One line per file in `raw/manifest.csv`: `id`, `source_id`, `url`, `retrieved_at`, `sha256`, `bytes`, `http_status`, `path`.
- Re-running a fetch creates a new dated folder. Nothing is overwritten.

### L1. Staged

Each source's rows as the source describes them. Field names and values are kept as written.

One file per source: `staged/<source>.jsonl`, one JSON object per row:

- `id`, `source_id`, `raw_file_id`, `locator` (e.g. Wikidata statement ID, `Mountains.html#table[2] row 14`, CSV line), `payload` (the row as parsed, original field names), `value_as_stated` (text, e.g. "8,848.86 m"), `unit_as_stated` (text, e.g. "m").

Why JSONL: one record per line streams without loading the file, diffs cleanly, and a broken line can be found and fixed.

### L2. Canonical facts

The shape the game reads from. Everything from every source ends up here.

Stored as one JSONL file per table: `data/canon/entity.jsonl`, `measure.jsonl`, `unit.csv`, `observation.jsonl`, `observation_link.jsonl`. The unit table is small, so it is CSV.

- **`entity`**: `id` (our ID, stable), `kind` (person, place, mountain, building, animal, team, award, event, record-holder, organisation, work), `label`, `ext_ids` (list of `{scheme, value}`, e.g. `wikidata: Q43373`, `ncaa_school: 1234`).
- **`measure`**: `id`, `name` ("elevation above sea level", "population", "lifespan", "race time"), `dimension` (length, count, duration, mass, speed, money, area, temperature, ratio, ordinal), `canonical_unit` (e.g. `m`, `count`, `s`).
- **`unit`**: `code` (e.g. `ft`, `mi`, `km/h`), `dimension`, `to_canonical` factor and offset. One registry; no conversions elsewhere.
- **`observation`**: one fact.
  - `id`, `entity_id`, `measure_id`
  - `value` (double, in the canonical unit)
  - `value_as_stated`, `unit_as_stated` (copied from L1)
  - `precision` (e.g. "to 0.01 m", "to nearest 1")
  - `context` (optional, a tag or qualifier: "sea level", "men's", "outdoor", "2024 season")
  - `time_point` or `period_start` / `period_end`; `as_of` (when the figure was true or published)
  - `source_id`, `locator`, `retrieved_at`
  - `status`: `candidate` | `corroborated` | `disputed` | `retired`
- **`observation_link`**: links two observations that describe the same fact from different sources, with the outcome of the comparison (`agrees`, `differs_by`, `supersedes`).

Records (Guinness-style "tallest", "fastest", "most") are observations. Example: entity = Usain Bolt, measure = race time, context = "100 m, Berlin 2009", value = 9.58, as_of = 2009-08-16. The record holder and the record are separate entities.

### L3. Tags and taxonomy

Files: `data/canon/tag.jsonl`, `entity_tag.jsonl`, `question_tag.jsonl`, and `data/taxonomy.json` for the topic tree.

- **`tag`**: `id`, `type` (`topic`, `place`, `person`, `era`, `org`, `event`, `record`), `scheme` (e.g. `taxonomy`, `wikidata`), `ref` (QID or taxonomy ID), `label`, `parent_id` (for topic trees).
- **`entity_tag`**: links an entity to a tag. For example, Boston Red Sox (team entity) → topic `sport.baseball`, place `Boston`.
- **`question_tag`**: links a question to a tag. Derived from its facts, from the entities it names, and from its date. A question about a celebrity baseball player gets `sport.baseball`, the player's entity tag, and the place where the game was played.

Tag sources are kept, so a derived tag can be reviewed.

### L4. Questions

Files: `data/canon/question.jsonl`, `question_fact.jsonl`.

- **`question`**: `id`, `kind` (quantity, count, duration, ratio), `prompt` per presentation, `unit` per presentation, `span`, `hard`, `status` (`candidate`, `verified`, `retired`), `template_id`.
- **`question_fact`**: the observation a question's answer comes from, and its role (`answer`, `context`).

A question's answer is always a single observation ID. Where a question needs a unit change (feet for US), the presentation derives the value from the canonical one through the unit registry.

### L5. Shipped bank (generated)

- `data/questions.json`: prompts, units, span, `hard`, tags, and the question's ID.
- `data/answers.json`: the true value per presentation and the one-line fact. No source IDs are needed for the game, but they remain in `data/canon/`.
- `data/sources.json`: each source's title, publisher, URL, licence, and attribution string. Kept current for later use; not shown to players now.

The game reads only these three files, and the answer key stays server-side as it does today.

---

## 5. How a source becomes a question

Example: "How tall is the Burj Khalifa, in metres?"

1. **Fetch.** Pull Wikidata item for Burj Khalifa with its height statements (`P2048`), plus the Wikipedia infobox for a cross-check. Raw JSON and wikitext saved to `raw/`.
2. **Adapt.** The Wikidata adapter reads statement `P2048`, value `828`, unit `metre`, qualifier `point in time`, and the reference URL. It writes one L1 row per statement with `locator = statement ID`.
3. **Normalize.** The measure "height" is mapped from `P2048`. Unit `metre` maps to `m`. The observation is stored with value 828, `as_of` from the qualifier, and the reference as `source_id`.
4. **Corroborate.** The Wikipedia infobox value is compared. If they agree, the observation is `corroborated`. If not, `disputed`.
5. **Compose.** A template for "height of a structure" produces the metric and US presentations. US is derived via the unit registry, so feet are not typed by hand.
6. **Tag.** Entity `Burj Khalifa` carries topic `architecture.building` and place `Dubai`. The question inherits them.
7. **Review.** A person approves the wording and sets `hard` and `span`. Status moves to `verified`.
8. **Export.** The build writes the three shipped JSON files.

Property IDs used above are from Wikidata and should be confirmed on wikidata.org when the adapter is written: `P2048` height, `P2044` elevation above sea level, `P1082` population, `P166` award received, `P569` date of birth.

---

## 6. Question templates

Questions come from templates over measures, so one measure can produce many questions.

| Template                  | Example                                                      | Measure            |
| ------------------------- | ------------------------------------------------------------ | ------------------ |
| Height or elevation of X  | "How high is Mount Fuji, in metres?"                         | elevation / height |
| Count of X                | "How many member states does the United Nations have?"       | count              |
| Population of X in year Y | "How many people lived in X in Y?"                           | population         |
| Record holder value       | "How long is the fastest recorded 100 m sprint, in seconds?" | race time          |
| Years since or duration   | "How many years ago did X happen?"                           | duration           |
| Medal or award count      | "How many Grammy Awards has X won?"                          | count              |

Templates carry `kind`, `unit`, a default `span`, and the prompt wording. Wording is reviewed per template, not per question.

---

## 7. Pilot topics

Chosen for variety of data shape, source, and audience appeal. Each pilot topic should have at least one value from a different source family (Wikidata, Wikipedia lists, open government data).

| Topic                       | Tags                                                             | Data shape                                            | Main sources                                                | Why                                                   |
| --------------------------- | ---------------------------------------------------------------- | ----------------------------------------------------- | ----------------------------------------------------------- | ----------------------------------------------------- |
| **Mountains and geography** | `geo.mountain`, place tags for countries                         | Elevations, lengths, areas                            | Wikidata, USGS, Wikipedia lists                             | Good numeric spread; already in the bank              |
| **Animals**                 | `animal.mammal`, `animal.bird`, `animal.insect`                  | Lifespans, top speeds, body mass, counts              | Wikidata, Wikipedia species pages                           | Strong audience appeal; plenty of records             |
| **Olympics**                | `sport.olympics`, `history.olympics`, place tags for host cities | Medal counts, records, dates, distances               | Wikipedia Olympic lists, Wikidata                           | Historical era tags; mixes sport and history          |
| **Music and the Grammys**   | `arts.music`, `awards.grammy`, `person` tags                     | Award counts, years, chart figures                    | Wikipedia Grammy lists, grammy.com (check terms), Wikidata  | Tests the person and award tags; arts coverage        |
| **Baseball**                | `sport.baseball`, team and city tags, `person` tags for players  | Season and career stats, attendances, park dimensions | Retrosheet, Lahman (with credit and share-alike), Wikipedia | Tests multi-tag questions: team, city, era, celebrity |

Also worth piloting later, as cross-cutting feeds rather than topics:

- **Guinness-style records**, from Wikipedia's record lists, tagged by their subject area.
- **Cities and states**, from Census and World Bank, for populations and areas.
- **Architecture and landmarks**, from Wikidata (height, year built, visitors), tagged by country and era.

The first batch is 50 questions across the five pilot topics, with at least 8 per topic and at least two questions in each that carry a person or place tag beyond the topic.

---

## 8. Phases

| Phase             | Output                                                                                                                                                  | Size             |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| 0. Decide         | Answers to section 9                                                                                                                                    | Short discussion |
| 1. Schema         | JSONL and CSV tables (L0 to L4); zod schemas in `src/contracts/`; unit table; measure list. Migrate the 24 current questions into L2 with their sources | Medium           |
| 2. Adapters       | Wikidata (SPARQL and dump), Wikipedia (action API, dumps), World Bank, Retrosheet and Lahman. Each with fixtures and tests                              | Medium           |
| 3. Pilot          | 50 questions across the five pilot topics, through the full pipeline, all `verified`                                                                    | Medium           |
| 4. Review tooling | A simple review queue (candidates, disputes, wording)                                                                                                   | Small            |
| 5. Scale          | More templates and topics; track verified count per topic and per tag                                                                                   | Ongoing          |

---

## 9. Decisions for you

Settled: TypeScript for the pipeline and the game, and JSONL/CSV files with no database.

1. **Verification bar.** One primary source to verify, or always two?
2. **Restricted sources.** Accept leaving out Sports-Reference, Olympedia, and NCAA.com until we ask their owners?
3. **Pilot topics.** Confirm the five in section 7, or swap any.
4. **Shipped source data.** Keep `data/sources.json` in the shipped bank (for later use) or keep it in `data/canon/` only?

---

## 10. Not yet checked

- Wikidata's robot policy and current rate limits (full text not read).
- Wikipedia's REST API details and dump cadence (sources disagreed; check `dumps.wikimedia.org` directly).
- Olympedia, Grammy.com, NCAA.com, and league stats terms.
- Emmy data: no structured source found. The Television Academy's own database needs checking.
- US Census, USGS and NOAA terms per dataset.
- Retrosheet's exact credit wording and whether it allows a derived question bank.
- Lahman / Baseball Databank share-alike: whether derived questions count as redistributing the tables.

---

## 11. Sources consulted

- Wikidata licensing and data access: https://www.wikidata.org/wiki/Wikidata:Licensing , https://www.wikidata.org/wiki/Wikidata:Data_access , https://www.wikidata.org/wiki/Wikidata:SPARQL_query_service
- Wikidata dumps: https://www.wikidata.org/wiki/Wikidata:Database_download
- Wikimedia dumps: https://meta.wikimedia.org/wiki/Data_dumps , https://meta.wikimedia.org/wiki/Data_dumps/Dump_frequency
- MediaWiki action API, parse module: https://www.mediawiki.org/wiki/API:Parsing_wikitext
- Wikipedia reuse: https://www.wikipedia.org/wiki/Wikipedia:Copying_within_Wikipedia , https://www.wikipedia.org/wiki/Wikipedia:PDCOPY
- Guinness World Records terms: https://www.guinnessworldrecords.com/using-this-website/terms-and-conditions
- World Bank terms: https://www.worldbank.org/en/about/legal/terms-of-use-for-datasets , https://datacatalog.worldbank.org/public-licenses
- Our World in Data: https://ourworldindata.org/faqs
- Sports-Reference data use: https://www.sports-reference.com/data_use.html
- Retrosheet notice: https://www.retrosheet.org/notice.txt
- Baseball Databank licence (via the GitHub mirror): https://github.com/cbwinslow/baseballdatabank
- Olympedia guidelines: https://www.olympedia.org/static/guidelines
- NCAA statistics hub: https://www.ncaa.org/championships/stat
- Grammy winners lists: https://www.grammy.com/news/2026-grammys-nominations-full-winners-nominees-list

Several of these were read as search-result snippets, not full policy pages. Section 10 lists what still needs a direct read.

---

## 12. Scaling plan: more questions, more variety

51 questions is 5 topics. Getting to hundreds across a real variety of categories needs two things: reusing
the pattern that already works on many more subjects, and fixing the one pattern (`P166`-style award
counts) that doesn't, instead of avoiding the whole category.

### 12.1 What already works — just needs more subjects

Every pilot topic followed the same shape: pick a Wikidata property that stores one clean number per
entity, confirm it per-entity (never trust a bare SPARQL range filter on it — see the mountain/unit-mixing
finding above), and watch for qualifiers that disambiguate an overloaded property (see the Olympics
finding). That shape is proven and cheap to repeat:

| Extension                               | Property              | Notes                                                                       |
| --------------------------------------- | --------------------- | --------------------------------------------------------------------------- |
| More mountains (Seven Summits, Rockies) | P2044 (elevation)     | Same code as `harvest-mountains.ts`, more QIDs                              |
| More countries (top 30 by population)   | P1082 (population)    | Same code as `harvest-population.ts`, more QIDs                             |
| Winter Olympics athlete counts          | P1132                 | Same code as `harvest-olympics.ts` — re-check the qualifier per item        |
| NFL/NBA/NHL stadium or arena capacity   | P1083 (capacity)      | Same code as `harvest-baseball-stadiums.ts`, different venues               |
| Tallest buildings                       | P2048 (height)        | Same per-entity-unit-check pattern as mountains                             |
| Longest rivers                          | P2043 (length)        | Same pattern                                                                |
| Largest lakes, country areas            | P2046 (area)          | Same pattern                                                                |
| US state population / area / high point | P1082 / P2046 / P2044 | Same pattern, state QIDs instead of country QIDs                            |
| Animal top speed, lifespan, mass        | P2255 / P2250 / P2067 | Same pattern; check these property ids via `wbsearchentities`, don't assume |
| Planets / moons (diameter, moon count)  | P2386 / P2051         | Same pattern                                                                |

None of this needs new adapter code. It needs a **reusable harvester** instead of a new hand-written script
per topic — see 12.3.

### 12.2 What doesn't work yet, and the actual fix

The Grammy problem will recur for any "how many awards/wins/titles does X have" question — Oscars, Emmys,
championship counts, career records. Wikidata's `P166`/`P1346`-style statements are edited piecemeal and
undercount almost everything with a long history. Don't route around this per-topic (skip-and-mark-disputed
works for one topic, not as a scaling strategy); build the one adapter that actually solves it:

- **A Wikipedia "List of ... winners/champions" table parser.** These list pages exist for almost every
  award and championship (Grammy, Oscar, Emmy, Super Bowl, World Series, etc.) and are kept far more
  complete than individual Wikidata statements, because editors maintain the list page directly. Fetch the
  page's wikitext via the MediaWiki action API (`action=parse&prop=wikitext`), parse its wikitable(s) into
  rows, and count/extract from the parsed rows rather than from per-entity statements. This is one adapter
  (`adapters/wikipedia-wikitext.ts`), reusable across every award/championship topic. Text pulled from
  Wikipedia is CC BY-SA — fine to derive facts and counts from, not fine to copy verbatim prose into a
  question's prompt (see section 0).
- Until that adapter exists, treat any "count of awards/wins" topic the way Grammys were treated: harvest,
  find the undercount, mark `disputed`, don't ship — rather than silently skip the topic or invent a number.

### 12.3 A reusable harvester, not a new script per topic

Each `harvest-*.ts` file today hand-rolls the same four steps: resolve QIDs via `wbsearchentities`, fetch
`Special:EntityData` per entity, read one property's claim (checking unit and/or a disambiguating
qualifier), and print the confirmed values. Worth factoring into one function once there are ~3 more
topics queued:

```ts
harvestSimpleQuantity({
  items: [{ qid, label }, ...],
  propertyId: 'P2048',
  expectedUnitQid: 'Q11573',        // metre; omit for unit-less counts
  disambiguateByQualifier?: { propertyId: 'P11279', acceptedValueQids: [...] }, // only when needed
})
```

This turns each new topic into a QID list plus a property id, not a new file — the actual bottleneck then
becomes resolving QIDs and checking for overloaded properties/undercounts once per topic, not writing code.

### 12.4 Suggested next batch (variety, not just volume)

Per your steer to be creative and keep a good variety, not just pile onto sports/geography:

- **Geography superlatives**: longest rivers, largest deserts, largest lakes, deepest ocean trenches.
- **Space**: planet diameters, moon counts, distances — all cleanly on Wikidata (P2386, P2051, P2583).
- **Animals**: top speed, lifespan, average mass for well-known species — same per-entity pattern.
- **US states and world capitals**: population, area, founding year.
- **More sports**: NFL/NBA/NHL venue capacities (P1083 already proven); Olympics winter editions.
- **Awards/records** (Grammy, Oscar, Emmy, championships): blocked on the wikitext adapter in 12.2 — do
  this one properly before shipping any award-count question, since the failure mode (badly incomplete
  Wikidata statements) is the same for every award, not specific to Grammys.

A reasonable next milestone: 100+ questions across 10+ categories using the reusable harvester (12.1–12.3)
before touching the wikitext adapter, since that's pure reuse of a pattern already proven correct; then the
wikitext adapter unlocks the awards/records category cleanly rather than shipping another disputed stub.

## 13. Progress (2026-12-22, continued): awards/records unlocked, 87 live questions

Pure reuse of the harvester (section 12.1) added three more topics: rivers (P2043 — real finding: river
length is stated in kilometres, not metres like mountain elevation; a first pass assumed the same unit and
every river was silently skipped), continental high points (P2044, clean), and NBA arenas (P1083, clean).
Animal top speed (P2052) turned out to be sparse on Wikidata — only 1 of 10 candidate species had a usable
statement (the cheetah, shipped); animal mass (P2067) is well-populated but carries the same kind of
per-claim ambiguity as the Olympics P1132 bug (male/female/juvenile variants with no clean single "the"
answer), so it was left unshipped rather than guessed.

**The awards/records gap from section 12.2 is now fixed.** Built
`scripts/pipeline/adapters/wikipedia-wikitext.ts`: fetches a page's wikitext via the MediaWiki action API
and extracts win/nomination counts from the `{{Infobox awards list}}` or `{{Infobox Musician Awards}}`
templates Wikipedia's "List of awards and nominations received by X" pages use (falling back to a lead-
prose regex when neither template is present). These are counts, not copied prose, so Wikipedia's CC BY-SA
text licence is not a concern (see section 0). Verified against the same three artists the Wikidata
undercount was found on, plus one Oscar/Emmy example to prove it generalizes:

| Subject       | Award  | Wikidata P166 (rejected) | Wikipedia infobox (shipped) |
| ------------- | ------ | ------------------------ | --------------------------- |
| Beyoncé       | Grammy | 12                       | **35**                      |
| Quincy Jones  | Grammy | 5                        | **28**                      |
| Alison Krauss | Grammy | 0                        | **27**                      |
| Meryl Streep  | Oscar  | —                        | **3**                       |
| Meryl Streep  | Emmy   | —                        | **4**                       |

All three previously `disputed` Grammy observations were fixed in place (same observation id, new value,
new source, status promoted to `corroborated`) rather than added as new rows, so this is a genuine fix, not
a parallel "better" copy left alongside the bad one.

Live bank is now 87 questions (from the original 24). Everything above is merged into `data/questions.json`
/ `data/answers.json` / `data/sources.json`, re-validated against the live `QuestionBankSchema` /
`AnswerBankSchema` and `checkConsistency`, and `data/canon/` stays the source of truth behind it.
