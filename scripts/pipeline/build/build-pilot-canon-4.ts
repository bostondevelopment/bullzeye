/**
 * Adds the first "scaling plan" batch (docs/question-sourcing-plan.md section 12) to data/canon/: tallest
 * buildings, five more countries, and NFL stadiums — all harvested live via harvest-batch-3.ts and the
 * reusable harvestSimpleQuantity helper. Idempotent, like the earlier build-pilot-canon*.ts scripts.
 *
 * Run with: npx tsx scripts/pipeline/build/build-pilot-canon-4.ts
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

const BUILDINGS: { qid: string; label: string; metres: number; locator: string }[] = [
  { qid: 'Q12495', label: 'Burj Khalifa', metres: 828, locator: 'Q12495#Q12495$76366bfe-44b2-a746-72f0-c7fe05037b4b' },
  {
    qid: 'Q18547',
    label: 'Shanghai Tower',
    metres: 632,
    locator: 'Q18547#Q18547$56a39a3b-44d9-b8b6-e313-0158ee63741d',
  },
  {
    qid: 'Q189476',
    label: 'Abraj Al Bait',
    metres: 607,
    locator: 'Q189476#Q189476$46e3fce7-4ef6-294f-d862-31a464f046f4',
  },
  {
    qid: 'Q1077308',
    label: 'Ping An Finance Centre',
    metres: 599.05,
    locator: 'Q1077308#Q1077308$343777e4-4b4f-a5a0-f969-2371bec179c8',
  },
  {
    qid: 'Q494895',
    label: 'Lotte World Tower',
    metres: 555.7,
    locator: 'Q494895#Q494895$7240a7e5-4bf3-6361-eee5-36377c3c287d',
  },
];

const COUNTRIES: { qid: string; label: string; population: number; asOf: string; locator: string }[] = [
  {
    qid: 'Q148',
    label: 'China',
    population: 1404890000,
    asOf: '2025',
    locator: 'Q148#Q148$0ea2b62d-4640-2be2-8752-1dbee0e20cae',
  },
  {
    qid: 'Q668',
    label: 'India',
    population: 1326093247,
    asOf: '2020-07',
    locator: 'Q668#Q668$afc7e5f0-4aa2-0eb8-ccda-b409463c0d71',
  },
  {
    qid: 'Q30',
    label: 'United States',
    population: 340110988,
    asOf: '2024-07',
    locator: 'Q30#Q30$a36cdd43-4028-802b-4878-1c81d10b1ae3',
  },
  {
    qid: 'Q252',
    label: 'Indonesia',
    population: 275439000,
    asOf: '2021',
    locator: 'Q252#Q252$6572b74d-43c9-2f35-c979-36bc7c35bd38',
  },
  {
    qid: 'Q843',
    label: 'Pakistan',
    population: 255219554,
    asOf: '2025',
    locator: 'Q843#Q843$3cb0a3e5-4cf2-851a-ac71-333c860b23ae',
  },
];

const NFL_STADIUMS: { qid: string; label: string; team: string; city: string; capacity: number; locator: string }[] = [
  {
    qid: 'Q860790',
    label: 'Lambeau Field',
    team: 'Green Bay Packers',
    city: 'Green Bay',
    capacity: 80750,
    locator: 'Q860790#Q860790$F80E46D7-47DA-4B0F-92BB-43B01B13DDF8',
  },
  {
    qid: 'Q838284',
    label: 'AT&T Stadium',
    team: 'Dallas Cowboys',
    city: 'Arlington',
    capacity: 90000,
    locator: 'Q838284#Q838284$6C69ACF7-6FAA-4881-9865-DC051C0C426F',
  },
  {
    qid: 'Q10862290',
    label: 'MetLife Stadium',
    team: 'New York Giants and Jets',
    city: 'East Rutherford',
    capacity: 82500,
    locator: 'Q10862290#Q10862290$C345A0C9-CD57-4176-8549-C5CE4A01F5D2',
  },
  {
    qid: 'Q19520501',
    label: 'SoFi Stadium',
    team: 'Los Angeles Rams and Chargers',
    city: 'Inglewood',
    capacity: 70240,
    locator: 'Q19520501#Q19520501$96071ed6-41f7-3270-6d73-ad22ed388a7e',
  },
  {
    qid: 'Q544553',
    label: 'Arrowhead Stadium',
    team: 'Kansas City Chiefs',
    city: 'Kansas City',
    capacity: 76416,
    locator: 'Q544553#Q544553$B3763EF2-28C5-48D9-BCD2-E789C5518B54',
  },
];

function slug(label: string): string {
  return label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function buildBuildings() {
  const entities: Entity[] = [];
  const observations: Observation[] = [];
  for (const b of BUILDINGS) {
    const id = `building-${slug(b.label)}`;
    entities.push({ id, kind: 'building', label: b.label, extIds: [{ scheme: 'wikidata', value: b.qid }] });
    observations.push({
      id: `${id}-height`,
      entityId: id,
      measureId: 'height',
      value: b.metres,
      valueAsStated: String(b.metres),
      unitAsStated: 'm',
      sourceId: 'wd-building-height',
      locator: b.locator,
      status: 'corroborated',
    });
  }
  return {
    entities,
    observations,
    source: WIKIDATA_SOURCE('wd-building-height', 'Wikidata: building height (P2048)', 'P2048'),
  };
}

function buildCountries() {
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
      valueAsStated: String(c.population),
      unitAsStated: 'count',
      asOf: c.asOf,
      sourceId: 'wd-country-population-2',
      locator: c.locator,
      status: 'corroborated',
    });
  }
  return {
    entities,
    observations,
    source: WIKIDATA_SOURCE('wd-country-population-2', 'Wikidata: country population (P1082), batch 2', 'P1082'),
  };
}

function buildNflStadiums() {
  const entities: Entity[] = [];
  const observations: Observation[] = [];
  for (const s of NFL_STADIUMS) {
    const id = `stadium-${slug(s.label)}`;
    entities.push({ id, kind: 'building', label: s.label, extIds: [{ scheme: 'wikidata', value: s.qid }] });
    observations.push({
      id: `${id}-capacity`,
      entityId: id,
      measureId: 'count',
      value: s.capacity,
      valueAsStated: String(s.capacity),
      unitAsStated: 'count',
      sourceId: 'wd-stadium-capacity-nfl',
      locator: s.locator,
      status: 'corroborated',
    });
  }
  return {
    entities,
    observations,
    source: WIKIDATA_SOURCE('wd-stadium-capacity-nfl', 'Wikidata: NFL stadium seating capacity (P1083)', 'P1083'),
  };
}

async function main() {
  const buildings = buildBuildings();
  const countries = buildCountries();
  const stadiums = buildNflStadiums();

  const newEntities = [...buildings.entities, ...countries.entities, ...stadiums.entities];
  const newSources = [buildings.source, countries.source, stadiums.source];
  const newObservations = [...buildings.observations, ...countries.observations, ...stadiums.observations];

  const t: CanonTables = {
    entities: newEntities,
    sources: newSources,
    observations: newObservations,
    measures: [],
    units: [],
    tags: [
      { id: 'topic-geo-building', type: 'topic', scheme: 'taxonomy', ref: 'geo.building', label: 'Tall buildings' },
      { id: 'topic-sport-nfl', type: 'topic', scheme: 'taxonomy', ref: 'sport.nfl', label: 'NFL' },
    ],
    entityTags: [
      ...buildings.entities.map((e) => ({ entityId: e.id, tagId: 'topic-geo-building' })),
      ...countries.entities.map((e) => ({ entityId: e.id, tagId: 'topic-geo-population' })),
      ...stadiums.entities.map((e) => ({ entityId: e.id, tagId: 'topic-sport-nfl' })),
    ],
    questions: [],
    questionTags: [],
    questionFacts: [],
  };

  for (const b of BUILDINGS) {
    const entityId = `building-${slug(b.label)}`;
    const qid = `bldg-${slug(b.label)}`;
    t.questions.push({
      id: qid,
      kind: 'quantity',
      status: 'verified',
      short: b.label,
      hard: 0.5,
      span: 3,
      metric: { prompt: `How tall is ${b.label}, in metres?`, unit: 'm' },
      us: { prompt: `How tall is ${b.label}, in feet?`, unit: 'ft' },
      templateId: 'elevation-of-x',
    });
    t.questionFacts.push({ questionId: qid, observationId: `${entityId}-height`, role: 'answer' });
    t.questionTags.push({ questionId: qid, tagId: 'topic-geo-building' });
  }

  for (const c of COUNTRIES) {
    const entityId = `country-${slug(c.label)}`;
    const qid = `pop2-${slug(c.label)}`;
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

  for (const s of NFL_STADIUMS) {
    const entityId = `stadium-${slug(s.label)}`;
    const qid = `nflcap-${slug(s.label)}`;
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
    t.questionTags.push({ questionId: qid, tagId: 'topic-sport-nfl' });
  }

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
