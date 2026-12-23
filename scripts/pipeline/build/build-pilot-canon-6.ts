/**
 * Replaces the disputed Wikidata P166 Grammy-win stubs (build-pilot-canon-2.ts) with corroborated values
 * from the Wikipedia wikitext adapter (adapters/wikipedia-wikitext.ts), and adds one Oscar/Emmy example
 * (Meryl Streep) proving the same adapter works across award families, not just Grammys. See
 * harvest-awards.ts for the live run that confirmed these numbers against public knowledge:
 *   Beyoncé 35 Grammys, Quincy Jones 28 Grammys, Alison Krauss 27 Grammys (vs. Wikidata's 12/5/0),
 *   Meryl Streep 3 Oscars, 4 Emmys.
 *
 * Run with: npx tsx scripts/pipeline/build/build-pilot-canon-6.ts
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

const WIKIPEDIA_SOURCE = (id: string, title: string, page: string): Source => ({
  id,
  title,
  publisher: 'Wikipedia',
  url: `https://en.wikipedia.org/wiki/${encodeURIComponent(page.replace(/ /g, '_'))}`,
  kind: 'encyclopedia',
  tier: 'secondary',
  licence: 'CC-BY-SA-4.0',
  retrievedAt: RETRIEVED,
  attribution: `Count derived from the "${page}" Wikipedia article's awards infobox, not copied prose.`,
});

const GRAMMY_WINS = [
  {
    entityId: 'person-beyonc',
    label: 'Beyoncé',
    wins: 35,
    page: 'List of awards and nominations received by Beyoncé',
    method: 'infobox-awards-list',
  },
  {
    entityId: 'person-quincy-jones',
    label: 'Quincy Jones',
    wins: 28,
    page: 'List of awards and nominations received by Quincy Jones',
    method: 'lead-prose',
  },
  {
    entityId: 'person-alison-krauss',
    label: 'Alison Krauss',
    wins: 27,
    page: 'List of awards and nominations received by Alison Krauss',
    method: 'infobox-musician-awards',
  },
];

const STREEP_ENTITY_ID = 'person-meryl-streep';
const STREEP_PAGE = 'List of awards and nominations received by Meryl Streep';

async function main() {
  const existing = await loadCanon('data/canon');

  const wikipediaSource = WIKIPEDIA_SOURCE(
    'wp-award-wins-infobox',
    'Wikipedia: "List of awards and nominations received by..." infobox win counts',
    'List of awards and nominations received by Beyoncé',
  );

  // Fix the three disputed Grammy observations in place: same observation id, new value, new source,
  // status upgraded to corroborated since the undercount is resolved.
  const fixedGrammyObservations: Observation[] = GRAMMY_WINS.map((g) => ({
    id: `${g.entityId}-grammy-wins`,
    entityId: g.entityId,
    measureId: 'award_count',
    value: g.wins,
    valueAsStated: String(g.wins),
    unitAsStated: 'count',
    sourceId: wikipediaSource.id,
    locator: `${g.page} (${g.method})`,
    status: 'corroborated',
  }));

  const streepEntity: Entity = { id: STREEP_ENTITY_ID, kind: 'person', label: 'Meryl Streep', extIds: [] };
  const streepOscar: Observation = {
    id: `${STREEP_ENTITY_ID}-oscar-wins`,
    entityId: STREEP_ENTITY_ID,
    measureId: 'award_count',
    value: 3,
    valueAsStated: '3',
    unitAsStated: 'count',
    sourceId: wikipediaSource.id,
    locator: `${STREEP_PAGE} (infobox-awards-list)`,
    status: 'corroborated',
  };
  const streepEmmy: Observation = {
    id: `${STREEP_ENTITY_ID}-emmy-wins`,
    entityId: STREEP_ENTITY_ID,
    measureId: 'award_count',
    value: 4,
    valueAsStated: '4',
    unitAsStated: 'count',
    sourceId: wikipediaSource.id,
    locator: `${STREEP_PAGE} (infobox-awards-list)`,
    status: 'corroborated',
  };

  const newQuestions = [
    {
      id: 'grammy-beyonce',
      kind: 'count' as const,
      status: 'verified' as const,
      short: 'Beyoncé',
      hard: 0.5,
      span: 2,
      metric: { prompt: 'How many Grammy Awards has Beyoncé won?', unit: 'count' },
      templateId: 'medal-or-award-count',
      entityId: 'person-beyonc',
      observationId: 'person-beyonc-grammy-wins',
    },
    {
      id: 'grammy-quincy-jones',
      kind: 'count' as const,
      status: 'verified' as const,
      short: 'Quincy Jones',
      hard: 0.55,
      span: 2,
      metric: { prompt: 'How many Grammy Awards has Quincy Jones won?', unit: 'count' },
      templateId: 'medal-or-award-count',
      entityId: 'person-quincy-jones',
      observationId: 'person-quincy-jones-grammy-wins',
    },
    {
      id: 'grammy-alison-krauss',
      kind: 'count' as const,
      status: 'verified' as const,
      short: 'Alison Krauss',
      hard: 0.55,
      span: 2,
      metric: { prompt: 'How many Grammy Awards has Alison Krauss won?', unit: 'count' },
      templateId: 'medal-or-award-count',
      entityId: 'person-alison-krauss',
      observationId: 'person-alison-krauss-grammy-wins',
    },
    {
      id: 'oscar-meryl-streep',
      kind: 'count' as const,
      status: 'verified' as const,
      short: 'Meryl Streep',
      hard: 0.5,
      span: 2,
      metric: { prompt: 'How many Academy Awards (Oscars) has Meryl Streep won?', unit: 'count' },
      templateId: 'medal-or-award-count',
      entityId: STREEP_ENTITY_ID,
      observationId: streepOscar.id,
    },
    {
      id: 'emmy-meryl-streep',
      kind: 'count' as const,
      status: 'verified' as const,
      short: 'Meryl Streep',
      hard: 0.5,
      span: 2,
      metric: { prompt: 'How many Emmy Awards has Meryl Streep won?', unit: 'count' },
      templateId: 'medal-or-award-count',
      entityId: STREEP_ENTITY_ID,
      observationId: streepEmmy.id,
    },
  ];

  const tags: CanonTables['tags'] = [
    ...existing.tags,
    {
      id: 'topic-awards-oscar',
      type: 'topic' as const,
      scheme: 'taxonomy' as const,
      ref: 'awards.oscar',
      label: 'Academy Awards',
    },
    {
      id: 'topic-awards-emmy',
      type: 'topic' as const,
      scheme: 'taxonomy' as const,
      ref: 'awards.emmy',
      label: 'Emmy Awards',
    },
  ].filter((tg, i, arr) => arr.findIndex((x) => x.id === tg.id) === i);

  const newEntityTags = [
    { entityId: STREEP_ENTITY_ID, tagId: 'topic-arts-music' },
    { entityId: STREEP_ENTITY_ID, tagId: 'topic-awards-oscar' },
    { entityId: STREEP_ENTITY_ID, tagId: 'topic-awards-emmy' },
    ...GRAMMY_WINS.map((g) => ({ entityId: g.entityId, tagId: 'topic-awards-grammy' })),
  ];

  const newQuestionTags = [
    { questionId: 'grammy-beyonce', tagId: 'topic-awards-grammy' },
    { questionId: 'grammy-quincy-jones', tagId: 'topic-awards-grammy' },
    { questionId: 'grammy-alison-krauss', tagId: 'topic-awards-grammy' },
    { questionId: 'oscar-meryl-streep', tagId: 'topic-awards-oscar' },
    { questionId: 'emmy-meryl-streep', tagId: 'topic-awards-emmy' },
  ];

  const newQuestionFacts = newQuestions.map((q) => ({
    questionId: q.id,
    observationId: q.observationId,
    role: 'answer' as const,
  }));

  const newObservations = [...fixedGrammyObservations, streepOscar, streepEmmy];
  const newObservationIds = new Set(newObservations.map((o) => o.id));
  const newQuestionIds = new Set(newQuestions.map((q) => q.id));

  const merged: CanonTables = {
    entities: [...existing.entities.filter((e) => e.id !== STREEP_ENTITY_ID), streepEntity],
    sources: [...existing.sources.filter((s) => s.id !== wikipediaSource.id), wikipediaSource],
    observations: [...existing.observations.filter((o) => !newObservationIds.has(o.id)), ...newObservations],
    measures: existing.measures,
    units: existing.units,
    tags,
    entityTags: [
      ...existing.entityTags.filter((et) => et.entityId !== STREEP_ENTITY_ID),
      ...existing.entityTags.filter(
        (et) => !GRAMMY_WINS.some((g) => g.entityId === et.entityId && et.tagId === 'topic-awards-grammy'),
      ),
      ...newEntityTags,
    ].filter((et, i, arr) => arr.findIndex((x) => x.entityId === et.entityId && x.tagId === et.tagId) === i),
    questions: [
      ...existing.questions.filter((q) => !newQuestionIds.has(q.id)),
      ...newQuestions.map(({ entityId: _e, observationId: _o, ...q }) => q),
    ],
    questionTags: [...existing.questionTags.filter((qt) => !newQuestionIds.has(qt.questionId)), ...newQuestionTags],
    questionFacts: [...existing.questionFacts.filter((qf) => !newQuestionIds.has(qf.questionId)), ...newQuestionFacts],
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
    `Fixed ${fixedGrammyObservations.length} Grammy observations (disputed -> corroborated), added Meryl Streep (Oscar + Emmy), ${newQuestions.length} verified questions total.`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
