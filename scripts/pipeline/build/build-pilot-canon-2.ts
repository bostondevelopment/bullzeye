/**
 * Adds three more pilot slices to data/canon/, from the live values confirmed by harvest-olympics.ts,
 * harvest-baseball-stadiums.ts and a SPARQL Grammy-win count check (see the comment on GRAMMY_ARTISTS
 * below). Idempotent, like build-pilot-canon.ts: safe to re-run.
 *
 * This does NOT touch data/questions.json, data/answers.json or data/scoring.json.
 * Run with: npx tsx scripts/pipeline/build/build-pilot-canon-2.ts
 */
import {
  type CanonTables,
  checkCanon,
  type Entity,
  type Observation,
  type Source,
} from '../../../src/contracts/canon.ts';
import { loadCanon, saveCanon } from '../lib/files.ts';

const RETRIEVED = '2026-12-21';

const WIKIDATA_SOURCE = (id: string, title: string, propertyId: string): Source => ({
  id,
  title,
  publisher: 'Wikidata',
  url: `https://www.wikidata.org/wiki/Property:${propertyId}`,
  kind: 'database',
  tier: 'primary',
  licence: 'CC0-1.0',
  retrievedAt: RETRIEVED,
});

const OLYMPICS: { qid: string; label: string; year: number; athletes: number; locator: string }[] = [
  {
    qid: 'Q995653',
    label: '2024 Summer Olympics',
    year: 2024,
    athletes: 10500,
    locator: 'Q995653#Q995653$b0bf19a8-4b30-0d95-bf9d-de9698ea66e1',
  },
  {
    qid: 'Q181278',
    label: '2020 Summer Olympics',
    year: 2021,
    athletes: 11420,
    locator: 'Q181278#Q181278$4a57b3b7-468b-c7a9-c95a-d355e6d3601d',
  },
  {
    qid: 'Q8613',
    label: '2016 Summer Olympics',
    year: 2016,
    athletes: 11238,
    locator: 'Q8613#Q8613$9f1bd3bc-4f42-c8da-63d8-f1de24b7dfa0',
  },
  {
    qid: 'Q8577',
    label: '2012 Summer Olympics',
    year: 2012,
    athletes: 10568,
    locator: 'Q8577#Q8577$979CB39E-9E76-41E0-8F05-B7AFDC88BEEC',
  },
  {
    qid: 'Q8567',
    label: '2008 Summer Olympics',
    year: 2008,
    athletes: 10942,
    locator: 'Q8567#Q8567$0B1AB49B-9684-46E9-8617-D1C021BB88EE',
  },
];

const STADIUMS: { qid: string; label: string; team: string; city: string; capacity: number; locator: string }[] = [
  {
    qid: 'Q49136',
    label: 'Fenway Park',
    team: 'Boston Red Sox',
    city: 'Boston',
    capacity: 37499,
    locator: 'Q49136#Q49136$D9DEFA51-76F2-465D-A282-4DEE706E538F',
  },
  {
    qid: 'Q753529',
    label: 'Yankee Stadium',
    team: 'New York Yankees',
    city: 'New York City',
    capacity: 49642,
    locator: 'Q753529#Q753529$8DECEDDF-17A8-469E-8F45-40A9200FE855',
  },
  {
    qid: 'Q247420',
    label: 'Dodger Stadium',
    team: 'Los Angeles Dodgers',
    city: 'Los Angeles',
    capacity: 56000,
    locator: 'Q247420#Q247420$08D06E0B-B108-4530-808E-A46A685F4B1E',
  },
  {
    qid: 'Q1052807',
    label: 'Wrigley Field',
    team: 'Chicago Cubs',
    city: 'Chicago',
    capacity: 41072,
    locator: 'Q1052807#Q1052807$7577111A-26C6-4DED-A5D4-28EE3377CCF6',
  },
  {
    qid: 'Q298585',
    label: 'Oracle Park',
    team: 'San Francisco Giants',
    city: 'San Francisco',
    capacity: 41915,
    locator: 'Q298585#Q298585$3CE02A1C-517A-4700-858E-72238B7AB62C',
  },
];

/**
 * Grammy win counts, NOT shipped as verified. A SPARQL query counted each artist's P166 ("award
 * received") statements whose value's label contains "Grammy": Quincy Jones = 5, Beyoncé = 12, Alison
 * Krauss = 0. Those numbers are far below the publicly reported win counts for all three (widely reported
 * as around 28, 35 and 27 respectively), which means Wikidata's P166 coverage for Grammy wins is badly
 * incomplete for these artists — many categories or editions are simply not recorded as statements.
 * Rather than ship Wikidata's undercount as fact, or substitute a number from memory (which the project's
 * own rule against fabricating answers rules out), these are stored as `disputed` observations: present
 * in canon, excluded from the shipped bank by export-bank.ts (which only exports `verified` questions),
 * and flagged here as needing a different source (e.g. a Wikipedia award-list page, once a wikitext
 * adapter exists) before a music/awards pilot question can ship.
 */
const GRAMMY_ARTISTS: { qid: string; label: string; wikidataCount: number; locator: string }[] = [
  {
    qid: 'Q193645',
    label: 'Quincy Jones',
    wikidataCount: 5,
    locator: 'Q193645 P166 (SPARQL COUNT, label contains "Grammy")',
  },
  {
    qid: 'Q36153',
    label: 'Beyoncé',
    wikidataCount: 12,
    locator: 'Q36153 P166 (SPARQL COUNT, label contains "Grammy")',
  },
  {
    qid: 'Q371782',
    label: 'Alison Krauss',
    wikidataCount: 0,
    locator: 'Q371782 P166 (SPARQL COUNT, label contains "Grammy")',
  },
];

function slug(label: string): string {
  return label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function buildOlympics() {
  const entities: Entity[] = [];
  const observations: Observation[] = [];
  for (const g of OLYMPICS) {
    const id = `olympics-${g.year}`;
    entities.push({ id, kind: 'event', label: g.label, extIds: [{ scheme: 'wikidata', value: g.qid }] });
    observations.push({
      id: `${id}-athletes`,
      entityId: id,
      measureId: 'count',
      value: g.athletes,
      valueAsStated: String(g.athletes),
      unitAsStated: 'count',
      asOf: String(g.year),
      sourceId: 'wd-olympics-participants',
      locator: g.locator,
      status: 'corroborated',
    });
  }
  return {
    entities,
    observations,
    source: WIKIDATA_SOURCE('wd-olympics-participants', 'Wikidata: Olympic Games participants (P1132)', 'P1132'),
  };
}

function buildStadiums() {
  const entities: Entity[] = [];
  const observations: Observation[] = [];
  for (const s of STADIUMS) {
    const id = `stadium-${slug(s.label)}`;
    entities.push({ id, kind: 'building', label: s.label, extIds: [{ scheme: 'wikidata', value: s.qid }] });
    observations.push({
      id: `${id}-capacity`,
      entityId: id,
      measureId: 'count',
      value: s.capacity,
      valueAsStated: String(s.capacity),
      unitAsStated: 'count',
      sourceId: 'wd-stadium-capacity',
      locator: s.locator,
      status: 'corroborated',
    });
  }
  return {
    entities,
    observations,
    source: WIKIDATA_SOURCE('wd-stadium-capacity', 'Wikidata: ballpark seating capacity (P1083)', 'P1083'),
  };
}

function buildGrammyDisputes() {
  const entities: Entity[] = [];
  const observations: Observation[] = [];
  for (const a of GRAMMY_ARTISTS) {
    const id = `person-${slug(a.label)}`;
    entities.push({ id, kind: 'person', label: a.label, extIds: [{ scheme: 'wikidata', value: a.qid }] });
    observations.push({
      id: `${id}-grammy-wins`,
      entityId: id,
      measureId: 'award_count',
      value: a.wikidataCount,
      valueAsStated: String(a.wikidataCount),
      unitAsStated: 'count',
      context: 'count derived from Wikidata P166 statements; known to be incomplete, see comment above',
      sourceId: 'wd-grammy-wins-disputed',
      locator: a.locator,
      status: 'disputed',
    });
  }
  return {
    entities,
    observations,
    source: WIKIDATA_SOURCE(
      'wd-grammy-wins-disputed',
      'Wikidata: Grammy wins via award received (P166) — incomplete, disputed',
      'P166',
    ),
  };
}

async function main() {
  const olympics = buildOlympics();
  const stadiums = buildStadiums();
  const grammy = buildGrammyDisputes();

  const newEntities = [...olympics.entities, ...stadiums.entities, ...grammy.entities];
  const newSources = [olympics.source, stadiums.source, grammy.source];
  const newObservations = [...olympics.observations, ...stadiums.observations, ...grammy.observations];

  const t: CanonTables = {
    entities: newEntities,
    sources: newSources,
    observations: newObservations,
    measures: [],
    units: [],
    tags: [
      { id: 'topic-sport-olympics', type: 'topic', scheme: 'taxonomy', ref: 'sport.olympics', label: 'Olympics' },
      { id: 'topic-sport-baseball', type: 'topic', scheme: 'taxonomy', ref: 'sport.baseball', label: 'Baseball' },
      { id: 'topic-arts-music', type: 'topic', scheme: 'taxonomy', ref: 'arts.music', label: 'Music' },
      { id: 'topic-awards-grammy', type: 'topic', scheme: 'taxonomy', ref: 'awards.grammy', label: 'Grammy Awards' },
      // Place tags, one per stadium's city: the plan's example of a multi-tag question (team + city), not
      // just "sport.baseball" alone.
      { id: 'place-boston', type: 'place', scheme: 'taxonomy', ref: 'us.ma.boston', label: 'Boston' },
      { id: 'place-nyc', type: 'place', scheme: 'taxonomy', ref: 'us.ny.nyc', label: 'New York City' },
      { id: 'place-los-angeles', type: 'place', scheme: 'taxonomy', ref: 'us.ca.los-angeles', label: 'Los Angeles' },
      { id: 'place-chicago', type: 'place', scheme: 'taxonomy', ref: 'us.il.chicago', label: 'Chicago' },
      {
        id: 'place-san-francisco',
        type: 'place',
        scheme: 'taxonomy',
        ref: 'us.ca.san-francisco',
        label: 'San Francisco',
      },
    ],
    entityTags: [
      ...olympics.entities.map((e) => ({ entityId: e.id, tagId: 'topic-sport-olympics' })),
      ...stadiums.entities.map((e) => ({ entityId: e.id, tagId: 'topic-sport-baseball' })),
      ...grammy.entities.map((e) => ({ entityId: e.id, tagId: 'topic-arts-music' })),
      ...grammy.entities.map((e) => ({ entityId: e.id, tagId: 'topic-awards-grammy' })),
    ],
    questions: [],
    questionTags: [],
    questionFacts: [],
  };

  for (const g of OLYMPICS) {
    const entityId = `olympics-${g.year}`;
    const qid = `oly-${g.year}`;
    t.questions.push({
      id: qid,
      kind: 'count',
      status: 'verified',
      short: g.label,
      hard: 0.5,
      span: 2,
      metric: { prompt: `How many athletes took part in the ${g.label}?`, unit: 'count' },
      templateId: 'medal-or-award-count',
    });
    t.questionFacts.push({ questionId: qid, observationId: `${entityId}-athletes`, role: 'answer' });
    t.questionTags.push({ questionId: qid, tagId: 'topic-sport-olympics' });
  }

  const placeTagByCity: Record<string, string> = {
    Boston: 'place-boston',
    'New York City': 'place-nyc',
    'Los Angeles': 'place-los-angeles',
    Chicago: 'place-chicago',
    'San Francisco': 'place-san-francisco',
  };
  for (const s of STADIUMS) {
    const entityId = `stadium-${slug(s.label)}`;
    const qid = `bbcap-${slug(s.label)}`;
    t.questions.push({
      id: qid,
      kind: 'count',
      status: 'verified',
      short: s.label,
      hard: 0.5,
      span: 2,
      metric: {
        prompt: `What is the seating capacity of ${s.label}, home of the ${s.team}, in ${s.city}?`,
        unit: 'count',
      },
      templateId: 'count-of-x',
    });
    t.questionFacts.push({ questionId: qid, observationId: `${entityId}-capacity`, role: 'answer' });
    t.questionTags.push(
      { questionId: qid, tagId: 'topic-sport-baseball' },
      { questionId: qid, tagId: placeTagByCity[s.city] as string },
    );
    t.entityTags.push({ entityId, tagId: placeTagByCity[s.city] as string });
  }

  // No questions are built from the Grammy observations: they are `disputed`, and checkCanon refuses a
  // `verified` question whose answer is not `corroborated`. The entities, source and observations are
  // still written, so the dispute is visible in canon rather than silently dropped.

  const newEntityIds = new Set(newEntities.map((e) => e.id));
  const newQuestionIds = new Set(t.questions.map((q) => q.id));
  const existing = await loadCanon('data/canon');
  const merged: CanonTables = {
    ...existing,
    entities: [...existing.entities.filter((e) => !newEntityIds.has(e.id)), ...t.entities],
    sources: [...existing.sources.filter((s) => !newSources.some((n) => n.id === s.id)), ...t.sources],
    observations: [
      ...existing.observations.filter((o) => !newObservations.some((n) => n.id === o.id)),
      ...t.observations,
    ],
    tags: [...existing.tags.filter((g) => !t.tags.some((n) => n.id === g.id)), ...t.tags],
    entityTags: [...existing.entityTags.filter((et) => !newEntityIds.has(et.entityId)), ...t.entityTags],
    questions: [...existing.questions.filter((q) => !newQuestionIds.has(q.id)), ...t.questions],
    questionTags: [...existing.questionTags.filter((qt) => !newQuestionIds.has(qt.questionId)), ...t.questionTags],
    questionFacts: [...existing.questionFacts.filter((qf) => !newQuestionIds.has(qf.questionId)), ...t.questionFacts],
  };

  const problems = checkCanon(merged);
  if (problems.length > 0) {
    console.error('Merged canon validation failed:');
    for (const p of problems) console.error(`  ${p}`);
    process.exitCode = 1;
    return;
  }
  await saveCanon('data/canon', merged);
  console.log(
    `Wrote ${newEntities.length} entities, ${newObservations.length} observations (3 disputed), ${t.questions.length} new verified questions.`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
