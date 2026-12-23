/**
 * Builds the two pilot slices (mountains, country population) into data/canon/, from the live values
 * confirmed by harvest-mountains.ts and harvest-population.ts. Run those first if the numbers need
 * refreshing; this script hard-codes their last confirmed output; see each observation's `locator` and
 * `sourceId` to re-derive it from Wikidata directly.
 *
 * This does NOT touch data/questions.json, data/answers.json or data/scoring.json: see
 * scripts/pipeline/build/export-bank.ts for the (separate, preview-only) step that would.
 *
 * Run with: npx tsx scripts/pipeline/build/build-pilot-canon.ts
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

const WIKIDATA_SOURCE = (id: string, title: string, qid: string): Source => ({
  id,
  title,
  publisher: 'Wikidata',
  url: `https://www.wikidata.org/wiki/${qid}`,
  kind: 'database',
  tier: 'primary',
  licence: 'CC0-1.0',
  retrievedAt: RETRIEVED,
});

const MOUNTAINS: { qid: string; label: string; metres: number; locator: string }[] = [
  { qid: 'Q513', label: 'Mount Everest', metres: 8848.86, locator: 'Q513#Q513$507DAC90-718D-41A7-BB1A-F5074A720AF1' },
  { qid: 'Q43512', label: 'K2', metres: 8611, locator: 'Q43512#Q43512$68A3B4BC-4530-40C7-899F-D2DCEF1BD23C' },
  {
    qid: 'Q82019',
    label: 'Kangchenjunga',
    metres: 8586,
    locator: 'Q82019#Q82019$DC1AFCA9-CA0E-4C73-AF93-8C831A543F5C',
  },
  { qid: 'Q168702', label: 'Lhotse', metres: 8516, locator: 'Q168702#Q168702$ED89526B-189F-4FA4-A71A-988EF01CDBFA' },
  { qid: 'Q169986', label: 'Makalu', metres: 8485, locator: 'Q169986#Q169986$F183FCC2-6CF2-47FA-A311-309D74E00026' },
  { qid: 'Q170089', label: 'Cho Oyu', metres: 8188, locator: 'Q170089#Q170089$FBF3D38E-8E91-46C9-8354-9ED58215152A' },
  {
    qid: 'Q165440',
    label: 'Dhaulagiri I',
    metres: 8167,
    locator: 'Q165440#Q165440$FBBA4526-B7E4-4F2E-9892-793A600FDF2A',
  },
  { qid: 'Q170070', label: 'Manaslu', metres: 8163, locator: 'Q170070#Q170070$87FA148E-B93B-4E24-9A86-904BAEB1EE98' },
  {
    qid: 'Q130736',
    label: 'Nanga Parbat',
    metres: 8126,
    locator: 'Q130736#Q130736$6CD8FC89-5D02-486D-8BFF-543258AC4A2D',
  },
  {
    qid: 'Q16466024',
    label: 'Annapurna I',
    metres: 8091,
    locator: 'Q16466024#Q16466024$D3B0FC4A-342A-4163-9209-338296B5EDBC',
  },
  {
    qid: 'Q187138',
    label: 'Gasherbrum I',
    metres: 8080,
    locator: 'Q187138#Q187138$EA5C1C6F-D1C9-4870-8E58-7A4EDFF598BB',
  },
  {
    qid: 'Q180996',
    label: 'Broad Peak',
    metres: 8051,
    locator: 'Q180996#Q180996$486C3BCB-E93C-4801-A0DE-6B68E29589EC',
  },
  {
    qid: 'Q186853',
    label: 'Gasherbrum II',
    metres: 8034,
    locator: 'Q186853#Q186853$C2AA873E-4F99-4448-8A58-674504300A71',
  },
  {
    qid: 'Q105124',
    label: 'Shishapangma',
    metres: 8027,
    locator: 'Q105124#Q105124$53677EDF-ACCF-4F8D-954A-E7460A730AC4',
  },
];

const COUNTRIES: { qid: string; label: string; population: number; asOf: string; locator: string }[] = [
  {
    qid: 'Q17',
    label: 'Japan',
    population: 123_802_000,
    asOf: '2024-10',
    locator: 'Q17#Q17$7cc26059-4216-c92c-a2ca-53761717ff54',
  },
  {
    qid: 'Q145',
    label: 'United Kingdom',
    population: 67_326_569,
    asOf: '2021',
    locator: 'Q145#Q145$b7f85836-41e4-0e58-3a05-1c568c56a780',
  },
  {
    qid: 'Q155',
    label: 'Brazil',
    population: 214_211_951,
    asOf: '2026-07',
    locator: 'Q155#Q155$8e091001-4508-3098-e88f-27747d906c44',
  },
  {
    qid: 'Q1033',
    label: 'Nigeria',
    population: 211_400_708,
    asOf: '2021-06',
    locator: 'Q1033#Q1033$3f482890-4d6b-d15a-d843-1876e76761f2',
  },
  {
    qid: 'Q79',
    label: 'Egypt',
    population: 114_500_000,
    asOf: '2026',
    locator: 'Q79#Q79$58BB8F77-BEB8-45EF-A62F-4204EDA71FD9',
  },
];

function slug(label: string): string {
  return label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function buildMountains(): { entities: Entity[]; sources: Source[]; observations: Observation[] } {
  const entities: Entity[] = [];
  const observations: Observation[] = [];
  for (const m of MOUNTAINS) {
    const id = `mountain-${slug(m.label)}`;
    entities.push({ id, kind: 'mountain', label: m.label, extIds: [{ scheme: 'wikidata', value: m.qid }] });
    observations.push({
      id: `${id}-elevation`,
      entityId: id,
      measureId: 'elevation_above_sea',
      value: m.metres,
      valueAsStated: `${m.metres} m`,
      unitAsStated: 'm',
      sourceId: 'wd-mountain-elevation',
      locator: m.locator,
      status: 'corroborated',
    });
  }
  return {
    entities,
    observations,
    sources: [WIKIDATA_SOURCE('wd-mountain-elevation', 'Wikidata: mountain elevations (P2044)', 'Property:P2044')],
  };
}

function buildPopulations(): { entities: Entity[]; sources: Source[]; observations: Observation[] } {
  const entities: Entity[] = [];
  const observations: Observation[] = [];
  for (const c of COUNTRIES) {
    const id = `country-${slug(c.label)}`;
    entities.push({ id, kind: 'place', label: c.label, extIds: [{ scheme: 'wikidata', value: c.qid }] });
    observations.push({
      id: `${id}-population`,
      entityId: id,
      measureId: 'population',
      value: c.population,
      valueAsStated: c.population.toLocaleString('en-US'),
      unitAsStated: 'count',
      asOf: c.asOf,
      sourceId: 'wd-country-population',
      locator: c.locator,
      status: 'corroborated',
    });
  }
  return {
    entities,
    observations,
    sources: [WIKIDATA_SOURCE('wd-country-population', 'Wikidata: country population (P1082)', 'Property:P1082')],
  };
}

async function main() {
  const mountains = buildMountains();
  const populations = buildPopulations();

  const t: CanonTables = {
    entities: [...mountains.entities, ...populations.entities],
    sources: [...mountains.sources, ...populations.sources],
    observations: [...mountains.observations, ...populations.observations],
    measures: [],
    units: [],
    tags: [
      { id: 'topic-geo-mountain', type: 'topic', scheme: 'taxonomy', ref: 'geo.mountain', label: 'Mountains' },
      { id: 'topic-geo-population', type: 'topic', scheme: 'taxonomy', ref: 'geo.population', label: 'Population' },
      { id: 'era-2020s', type: 'era', scheme: 'taxonomy', ref: '2020-2029', label: '2020s' },
    ],
    entityTags: [
      ...mountains.entities.map((e) => ({ entityId: e.id, tagId: 'topic-geo-mountain' })),
      ...populations.entities.map((e) => ({ entityId: e.id, tagId: 'topic-geo-population' })),
    ],
    questions: [],
    questionTags: [],
    questionFacts: [],
  };

  for (const m of MOUNTAINS) {
    const entityId = `mountain-${slug(m.label)}`;
    const qid = `mtn-${slug(m.label)}`;
    // The shipped bank's original 24 questions already have an "everest" elevation question (no citation,
    // but present) — ship this entity/observation into canon for completeness, but skip the duplicate
    // question so the live-bank merge script doesn't keep re-adding a second Everest question every batch.
    if (m.label === 'Mount Everest') continue;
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

  for (const c of COUNTRIES) {
    const entityId = `country-${slug(c.label)}`;
    const qid = `pop-${slug(c.label)}`;
    t.questions.push({
      id: qid,
      kind: 'count',
      status: 'verified',
      short: c.label,
      hard: 0.55,
      span: 2,
      metric: { prompt: `What was the population of ${c.label} as of ${c.asOf}?`, unit: 'count' },
      templateId: 'population-of-x-in-year-y',
    });
    t.questionFacts.push({ questionId: qid, observationId: `${entityId}-population`, role: 'answer' });
    t.questionTags.push({ questionId: qid, tagId: 'topic-geo-population' });
  }

  // Merge with whatever is already in data/canon/ (the unit and measure seed tables), rather than replace.
  // t.measures and t.units are intentionally empty here: this script adds entities, sources, observations,
  // tags and questions, and relies on the measures/units already seeded in data/canon/.
  // Re-running this script must be idempotent: for every id this script owns, the existing rows (and any
  // link rows keyed by that id) are dropped before the freshly built ones are added back.
  const newEntityIds = new Set(t.entities.map((e) => e.id));
  const newQuestionIds = new Set(t.questions.map((q) => q.id));
  const existing = await loadCanon('data/canon');
  const merged: CanonTables = {
    ...existing,
    entities: [...existing.entities.filter((e) => !newEntityIds.has(e.id)), ...t.entities],
    sources: [...existing.sources.filter((s) => !t.sources.some((n) => n.id === s.id)), ...t.sources],
    observations: [
      ...existing.observations.filter((o) => !t.observations.some((n) => n.id === o.id)),
      ...t.observations,
    ],
    tags: [...existing.tags.filter((g) => !t.tags.some((n) => n.id === g.id)), ...t.tags],
    entityTags: [...existing.entityTags.filter((et) => !newEntityIds.has(et.entityId)), ...t.entityTags],
    questions: [...existing.questions.filter((q) => !newQuestionIds.has(q.id)), ...t.questions],
    questionTags: [...existing.questionTags.filter((qt) => !newQuestionIds.has(qt.questionId)), ...t.questionTags],
    questionFacts: [...existing.questionFacts.filter((qf) => !newQuestionIds.has(qf.questionId)), ...t.questionFacts],
  };
  const finalProblems = checkCanon(merged);
  if (finalProblems.length > 0) {
    console.error('Merged canon validation failed:');
    for (const p of finalProblems) console.error(`  ${p}`);
    process.exitCode = 1;
    return;
  }
  await saveCanon('data/canon', merged);
  console.log(
    `Wrote ${t.entities.length} entities, ${t.observations.length} observations, ${t.questions.length} questions.`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
