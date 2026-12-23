/**
 * Third scaling-plan batch into data/canon/: rivers, continental high points, NBA arenas, and one animal
 * top-speed fact (cheetah — the only one of five candidate species with a usable P2052 statement; see
 * harvest-batch-4.ts for the rest, skipped rather than guessed). All harvested live via harvest-batch-4.ts
 * and the reusable harvestSimpleQuantity helper. Idempotent, like the earlier build-pilot-canon*.ts.
 *
 * Run with: npx tsx scripts/pipeline/build/build-pilot-canon-5.ts
 */
import {
  type CanonTables,
  checkCanon,
  type Entity,
  type Observation,
  type Source,
} from '../../../src/contracts/canon.ts';
import { loadCanon, saveCanon } from '../lib/files.ts';

const RETRIEVED = '2026-12-22';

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

const RIVERS: { qid: string; label: string; km: number; locator: string }[] = [
  { qid: 'Q3392', label: 'Nile', km: 6650, locator: 'Q3392#Q3392$2a0f0e27-4d98-2522-d7eb-5c3f64797e26' },
  { qid: 'Q3783', label: 'Amazon', km: 6400, locator: 'Q3783#Q3783$868009a4-4217-7aa5-da1b-3b57856372dd' },
  { qid: 'Q5413', label: 'Yangtze', km: 6300, locator: 'Q5413#Q5413$042ef160-4b61-5e10-a9cb-bed5ab697d7b' },
  { qid: 'Q1497', label: 'Mississippi River', km: 3766, locator: 'Q1497#Q1497$cad6e5b1-44fd-714b-4632-f4a7dd11e69c' },
  { qid: 'Q78707', label: 'Yenisei', km: 3487, locator: 'Q78707#Q78707$CA4C2BCF-FAB8-4F03-832B-FA08C37F1C98' },
];

const HIGH_POINTS: { qid: string; label: string; metres: number; locator: string }[] = [
  { qid: 'Q130018', label: 'Denali', metres: 6190, locator: 'Q130018#Q130018$c13552cc-4ae0-fc56-e6f0-4d1189c0cade' },
  {
    qid: 'Q7296',
    label: 'Mount Kilimanjaro',
    metres: 5895,
    locator: 'Q7296#Q7296$e28b9d15-47b5-8175-c035-3863816bed7d',
  },
  { qid: 'Q39739', label: 'Aconcagua', metres: 6962, locator: 'Q39739#Q39739$23C9D15C-96AE-4678-B8AA-5751732C679B' },
  { qid: 'Q43105', label: 'Mount Elbrus', metres: 5642, locator: 'Q43105#Q43105$AB579DED-C67A-4E5C-83BC-3F3D3DE28449' },
  {
    qid: 'Q163758',
    label: 'Vinson Massif',
    metres: 4892,
    locator: 'Q163758#Q163758$15F614B5-3F4C-4EFD-BF5D-8B9CD9297F84',
  },
];

const NBA_ARENAS: { qid: string; label: string; team: string; city: string; capacity: number; locator: string }[] = [
  {
    qid: 'Q186125',
    label: 'Madison Square Garden',
    team: 'New York Knicks',
    city: 'New York City',
    capacity: 19812,
    locator: 'Q186125#Q186125$24B09269-574D-4EF2-92AA-D5237D677CA0',
  },
  {
    qid: 'Q186080',
    label: 'Crypto.com Arena',
    team: 'Los Angeles Lakers and Clippers',
    city: 'Los Angeles',
    capacity: 19060,
    locator: 'Q186080#Q186080$06C407B6-09FD-43FA-B925-362579E68CFD',
  },
  {
    qid: 'Q639975',
    label: 'United Center',
    team: 'Chicago Bulls',
    city: 'Chicago',
    capacity: 23500,
    locator: 'Q639975#Q639975$150F8AB6-0B64-4AA1-A0A0-F017FA4DA814',
  },
  {
    qid: 'Q432105',
    label: 'TD Garden',
    team: 'Boston Celtics',
    city: 'Boston',
    capacity: 18624,
    locator: 'Q432105#Q432105$5241485C-F5F6-4B3E-BB8F-25C7ABB8595C',
  },
  {
    qid: 'Q15262098',
    label: 'Chase Center',
    team: 'Golden State Warriors',
    city: 'San Francisco',
    capacity: 18000,
    locator: 'Q15262098#Q15262098$7D242843-9D24-41AA-B048-29348B8F9D80',
  },
];

const CHEETAH = {
  qid: 'Q23907',
  label: 'Cheetah',
  kmh: 120,
  locator: 'Q23907#Q23907$90ef6414-4522-c165-8f80-de758f343705',
};

function slug(label: string): string {
  return label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function buildRivers() {
  const entities: Entity[] = [];
  const observations: Observation[] = [];
  for (const r of RIVERS) {
    const id = `river-${slug(r.label)}`;
    entities.push({ id, kind: 'place', label: r.label, extIds: [{ scheme: 'wikidata', value: r.qid }] });
    observations.push({
      id: `${id}-length`,
      entityId: id,
      measureId: 'length',
      value: r.km * 1000,
      valueAsStated: String(r.km),
      unitAsStated: 'km',
      sourceId: 'wd-river-length',
      locator: r.locator,
      status: 'corroborated',
    });
  }
  return {
    entities,
    observations,
    source: WIKIDATA_SOURCE('wd-river-length', 'Wikidata: river length (P2043)', 'P2043'),
  };
}

function buildHighPoints() {
  const entities: Entity[] = [];
  const observations: Observation[] = [];
  for (const m of HIGH_POINTS) {
    const id = `mountain-${slug(m.label)}`;
    entities.push({ id, kind: 'mountain', label: m.label, extIds: [{ scheme: 'wikidata', value: m.qid }] });
    observations.push({
      id: `${id}-elevation`,
      entityId: id,
      measureId: 'elevation_above_sea',
      value: m.metres,
      valueAsStated: String(m.metres),
      unitAsStated: 'm',
      sourceId: 'wd-mountain-elevation-2',
      locator: m.locator,
      status: 'corroborated',
    });
  }
  return {
    entities,
    observations,
    source: WIKIDATA_SOURCE('wd-mountain-elevation-2', 'Wikidata: mountain elevations (P2044), batch 2', 'P2044'),
  };
}

function buildNbaArenas() {
  const entities: Entity[] = [];
  const observations: Observation[] = [];
  for (const a of NBA_ARENAS) {
    const id = `arena-${slug(a.label)}`;
    entities.push({ id, kind: 'building', label: a.label, extIds: [{ scheme: 'wikidata', value: a.qid }] });
    observations.push({
      id: `${id}-capacity`,
      entityId: id,
      measureId: 'count',
      value: a.capacity,
      valueAsStated: String(a.capacity),
      unitAsStated: 'count',
      sourceId: 'wd-arena-capacity-nba',
      locator: a.locator,
      status: 'corroborated',
    });
  }
  return {
    entities,
    observations,
    source: WIKIDATA_SOURCE('wd-arena-capacity-nba', 'Wikidata: NBA arena seating capacity (P1083)', 'P1083'),
  };
}

function buildCheetah() {
  const id = 'animal-cheetah';
  const entity: Entity = {
    id,
    kind: 'animal',
    label: CHEETAH.label,
    extIds: [{ scheme: 'wikidata', value: CHEETAH.qid }],
  };
  const observation: Observation = {
    id: `${id}-top-speed`,
    entityId: id,
    measureId: 'top_speed',
    value: CHEETAH.kmh,
    valueAsStated: String(CHEETAH.kmh),
    unitAsStated: 'km/h',
    sourceId: 'wd-animal-speed',
    locator: CHEETAH.locator,
    status: 'corroborated',
  };
  return {
    entity,
    observation,
    source: WIKIDATA_SOURCE('wd-animal-speed', 'Wikidata: animal top speed (P2052)', 'P2052'),
  };
}

async function main() {
  const rivers = buildRivers();
  const highPoints = buildHighPoints();
  const arenas = buildNbaArenas();
  const cheetah = buildCheetah();

  const newEntities = [...rivers.entities, ...highPoints.entities, ...arenas.entities, cheetah.entity];
  const newSources = [rivers.source, highPoints.source, arenas.source, cheetah.source];
  const newObservations = [
    ...rivers.observations,
    ...highPoints.observations,
    ...arenas.observations,
    cheetah.observation,
  ];

  const t: CanonTables = {
    entities: newEntities,
    sources: newSources,
    observations: newObservations,
    measures: [],
    units: [],
    tags: [
      { id: 'topic-geo-river', type: 'topic', scheme: 'taxonomy', ref: 'geo.river', label: 'Rivers' },
      { id: 'topic-sport-nba', type: 'topic', scheme: 'taxonomy', ref: 'sport.nba', label: 'NBA' },
      { id: 'topic-animals', type: 'topic', scheme: 'taxonomy', ref: 'animals', label: 'Animals' },
    ],
    entityTags: [
      ...rivers.entities.map((e) => ({ entityId: e.id, tagId: 'topic-geo-river' })),
      ...highPoints.entities.map((e) => ({ entityId: e.id, tagId: 'topic-geo-mountain' })),
      ...arenas.entities.map((e) => ({ entityId: e.id, tagId: 'topic-sport-nba' })),
      { entityId: cheetah.entity.id, tagId: 'topic-animals' },
    ],
    questions: [],
    questionTags: [],
    questionFacts: [],
  };

  for (const r of RIVERS) {
    const entityId = `river-${slug(r.label)}`;
    const qid = `river-${slug(r.label)}`;
    t.questions.push({
      id: qid,
      kind: 'quantity',
      status: 'verified',
      short: r.label,
      hard: 0.5,
      span: 3,
      metric: { prompt: `How long is the ${r.label}, in kilometres?`, unit: 'km' },
      us: { prompt: `How long is the ${r.label}, in miles?`, unit: 'mi' },
      templateId: 'elevation-of-x',
    });
    t.questionFacts.push({ questionId: qid, observationId: `${entityId}-length`, role: 'answer' });
    t.questionTags.push({ questionId: qid, tagId: 'topic-geo-river' });
  }

  for (const m of HIGH_POINTS) {
    const entityId = `mountain-${slug(m.label)}`;
    const qid = `hp-${slug(m.label)}`;
    t.questions.push({
      id: qid,
      kind: 'quantity',
      status: 'verified',
      short: m.label,
      hard: 0.45,
      span: 4,
      metric: { prompt: `How high is ${m.label} above sea level, in metres?`, unit: 'm' },
      us: { prompt: `How high is ${m.label} above sea level, in feet?`, unit: 'ft' },
      templateId: 'elevation-of-x',
    });
    t.questionFacts.push({ questionId: qid, observationId: `${entityId}-elevation`, role: 'answer' });
    t.questionTags.push({ questionId: qid, tagId: 'topic-geo-mountain' });
  }

  for (const a of NBA_ARENAS) {
    const entityId = `arena-${slug(a.label)}`;
    const qid = `nbacap-${slug(a.label)}`;
    t.questions.push({
      id: qid,
      kind: 'count',
      status: 'verified',
      short: a.label,
      hard: 0.5,
      span: 2,
      metric: {
        prompt: `What is the seating capacity of ${a.label}, home of the ${a.team}, in ${a.city}?`,
        unit: 'count',
      },
      templateId: 'count-of-x',
    });
    t.questionFacts.push({ questionId: qid, observationId: `${entityId}-capacity`, role: 'answer' });
    t.questionTags.push({ questionId: qid, tagId: 'topic-sport-nba' });
  }

  t.questions.push({
    id: 'speed-cheetah',
    kind: 'quantity',
    status: 'verified',
    short: 'Cheetah',
    hard: 0.5,
    span: 2,
    metric: { prompt: 'What is the top speed of a cheetah, in km/h?', unit: 'km/h' },
    us: { prompt: 'What is the top speed of a cheetah, in mph?', unit: 'mph' },
    templateId: 'elevation-of-x',
  });
  t.questionFacts.push({
    questionId: 'speed-cheetah',
    observationId: `${cheetah.entity.id}-top-speed`,
    role: 'answer',
  });
  t.questionTags.push({ questionId: 'speed-cheetah', tagId: 'topic-animals' });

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
    `Wrote ${newEntities.length} entities, ${newObservations.length} observations, ${t.questions.length} new verified questions.`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
