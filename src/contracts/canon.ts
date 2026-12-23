import { z } from 'zod';

/**
 * Canonical fact layer (see docs/question-sourcing-plan.md section 4).
 * Every source lands here, whatever its original form. Files live in data/canon/ as JSONL (one record per line)
 * or CSV (units). The shipped bank is generated from these tables; the game never reads them directly.
 */

const Id = z.string().regex(/^[a-z0-9][a-z0-9._-]*$/, 'lowercase id: letters, digits, dot, dash, underscore');
const IsoDate = z.string().regex(/^\d{4}(-\d{2}(-\d{2})?)?$/, 'date as YYYY, YYYY-MM or YYYY-MM-DD');

export const EntityKindSchema = z.enum([
  'person',
  'place',
  'mountain',
  'building',
  'animal',
  'team',
  'award',
  'event',
  'organisation',
  'work',
  'record',
  'thing',
]);

export const ExtIdSchema = z.object({ scheme: z.string().min(1), value: z.string().min(1) });

export const EntitySchema = z.object({
  id: Id,
  kind: EntityKindSchema,
  label: z.string().min(1),
  extIds: z.array(ExtIdSchema).default([]),
});

export const DimensionSchema = z.enum([
  'length',
  'area',
  'count',
  'duration',
  'mass',
  'speed',
  'temperature',
  'money',
  'ratio',
]);

export const MeasureSchema = z.object({
  id: Id,
  name: z.string().min(1),
  dimension: DimensionSchema,
  canonicalUnit: z.string().min(1),
});

/** One row of data/canon/unit.csv. `canonical = value * factor + offset`. */
export const UnitSchema = z.object({
  code: z.string().min(1),
  dimension: DimensionSchema,
  canonical: z.string().min(1),
  factor: z.number().positive().finite(),
  offset: z.number().finite(),
  /** Other words a player might type for this unit, e.g. "kilometers", "kilometre" for "km". */
  synonyms: z.array(z.string().min(1)).default([]),
});

export const SourceKindSchema = z.enum([
  'database',
  'official-statistics',
  'report',
  'record-body',
  'encyclopedia',
  'dataset',
  'news',
  'crowd',
]);

export const SourceSchema = z.object({
  id: Id,
  title: z.string().min(1),
  publisher: z.string().min(1),
  url: z.string().url(),
  kind: SourceKindSchema,
  /** primary: the owner or an official body. secondary: anything that repeats another source. */
  tier: z.enum(['primary', 'secondary']),
  /** SPDX-style code or a short description, e.g. CC0-1.0, CC-BY-4.0, "Retrosheet notice". */
  licence: z.string().min(1),
  /** Required attribution text when the licence needs it. */
  attribution: z.string().optional(),
  /** When the source was read. */
  retrievedAt: IsoDate,
});

export const ObservationStatusSchema = z.enum(['candidate', 'corroborated', 'disputed', 'retired']);

export const ObservationSchema = z.object({
  id: Id,
  entityId: Id,
  measureId: Id,
  /** Value in the measure's canonical unit. */
  value: z.number().finite(),
  /** The value as the source wrote it, e.g. "8,848.86 m". */
  valueAsStated: z.string().min(1),
  /** The unit code as the source wrote it, e.g. "metre". Must exist in unit.csv after mapping. */
  unitAsStated: z.string().min(1),
  /** How exact the figure is, e.g. "to 0.01 m". */
  precision: z.string().optional(),
  /** Qualifier that narrows the fact, e.g. "sea level", "men's", "2024 season". */
  context: z.string().optional(),
  /** When the figure was true or published. Required for time-sensitive measures. */
  asOf: IsoDate.optional(),
  sourceId: Id,
  /** The route a value came through when it is not the original source, e.g. a SportsDataverse release. */
  via: z.string().min(1).optional(),
  /** Where in the source: statement ID, table and row, CSV line, etc. */
  locator: z.string().min(1),
  /** Raw file this came from (id in raw/manifest.csv), so the fetch can be reproduced. */
  rawFileId: z.string().min(1).optional(),
  status: ObservationStatusSchema,
});

export const TagTypeSchema = z.enum(['topic', 'place', 'person', 'era', 'org', 'event', 'record']);

export const TagSchema = z.object({
  id: Id,
  type: TagTypeSchema,
  /** 'taxonomy' for our own topic tree, 'wikidata' for QIDs. */
  scheme: z.enum(['taxonomy', 'wikidata']),
  ref: z.string().min(1),
  label: z.string().min(1),
  parentId: Id.optional(),
});

export const EntityTagSchema = z.object({ entityId: Id, tagId: Id });

export const QuestionStatusSchema = z.enum(['candidate', 'verified', 'retired']);

export const CanonQuestionSchema = z.object({
  id: Id,
  kind: z.enum(['quantity', 'count', 'duration', 'ratio']),
  status: QuestionStatusSchema,
  /** The shipped bank's display label (its "short" field). Set explicitly from the real subject's label
   * at build time (e.g. "Gasherbrum II", "2024 Summer Olympics") — never derived from `id` by stripping
   * prefixes and title-casing, which mangled "Gasherbrum II" into "Gasherbrum Ii" and "oly-2024" into
   * "Oly 2024" the first time this bank was exported. */
  short: z.string().min(1),
  /** Crowd drift and spread factor, 0 to 1. Set by hand; see calibration in the plan. */
  hard: z.number().min(0).max(1),
  span: z.number().int().min(1).max(6),
  metric: z.object({ prompt: z.string().min(1), unit: z.string().min(1) }),
  us: z.object({ prompt: z.string().min(1), unit: z.string().min(1) }).optional(),
  templateId: Id.optional(),
});

export const QuestionTagSchema = z.object({ questionId: Id, tagId: Id });

export const QuestionFactSchema = z.object({
  questionId: Id,
  observationId: Id,
  role: z.enum(['answer', 'context']),
});

export type Entity = z.infer<typeof EntitySchema>;
export type Measure = z.infer<typeof MeasureSchema>;
export type Unit = z.infer<typeof UnitSchema>;
export type Source = z.infer<typeof SourceSchema>;
export type Observation = z.infer<typeof ObservationSchema>;
export type Tag = z.infer<typeof TagSchema>;
export type EntityTag = z.infer<typeof EntityTagSchema>;
export type CanonQuestion = z.infer<typeof CanonQuestionSchema>;
export type QuestionTag = z.infer<typeof QuestionTagSchema>;
export type QuestionFact = z.infer<typeof QuestionFactSchema>;

export interface CanonTables {
  entities: Entity[];
  measures: Measure[];
  units: Unit[];
  sources: Source[];
  observations: Observation[];
  tags: Tag[];
  entityTags: EntityTag[];
  questions: CanonQuestion[];
  questionTags: QuestionTag[];
  questionFacts: QuestionFact[];
}

/** Checks what a per-row schema cannot: every reference resolves, every id is unique, units match dimensions. */
export function checkCanon(t: CanonTables): string[] {
  const errs: string[] = [];
  const unique = (label: string, ids: string[]) => {
    const seen = new Set<string>();
    for (const id of ids) {
      if (seen.has(id)) errs.push(`${label} [${id}] is duplicated`);
      seen.add(id);
    }
    return seen;
  };
  const entityIds = unique(
    'entity',
    t.entities.map((e) => e.id),
  );
  unique(
    'measure',
    t.measures.map((m) => m.id),
  );
  const sourceIds = unique(
    'source',
    t.sources.map((s) => s.id),
  );
  const observationIds = unique(
    'observation',
    t.observations.map((o) => o.id),
  );
  const tagIds = unique(
    'tag',
    t.tags.map((g) => g.id),
  );
  const questionIds = unique(
    'question',
    t.questions.map((q) => q.id),
  );
  unique(
    'unit',
    t.units.map((u) => u.code),
  );

  const unitByCode = new Map(t.units.map((u) => [u.code, u]));
  const measureById = new Map(t.measures.map((m) => [m.id, m]));
  for (const m of t.measures) {
    const u = unitByCode.get(m.canonicalUnit);
    if (!u) errs.push(`measure [${m.id}] canonical unit "${m.canonicalUnit}" is not in unit.csv`);
    else if (u.dimension !== m.dimension)
      errs.push(`measure [${m.id}] is ${m.dimension} but unit ${u.code} is ${u.dimension}`);
  }
  for (const o of t.observations) {
    const at = `observation [${o.id}]`;
    if (!entityIds.has(o.entityId)) errs.push(`${at} entity "${o.entityId}" does not exist`);
    if (!sourceIds.has(o.sourceId)) errs.push(`${at} source "${o.sourceId}" does not exist`);
    const m = measureById.get(o.measureId);
    if (!m) errs.push(`${at} measure "${o.measureId}" does not exist`);
    else {
      const stated = unitByCode.get(o.unitAsStated);
      if (stated && stated.dimension !== m.dimension)
        errs.push(`${at} unit ${o.unitAsStated} does not match measure ${m.id} (${m.dimension})`);
    }
  }
  for (const e of t.entityTags) {
    if (!entityIds.has(e.entityId)) errs.push(`entity-tag entity "${e.entityId}" does not exist`);
    if (!tagIds.has(e.tagId)) errs.push(`entity-tag tag "${e.tagId}" does not exist`);
  }
  for (const tag of t.tags)
    if (tag.parentId && !tagIds.has(tag.parentId)) errs.push(`tag [${tag.id}] parent does not exist`);
  for (const qt of t.questionTags) {
    if (!questionIds.has(qt.questionId)) errs.push(`question-tag question "${qt.questionId}" does not exist`);
    if (!tagIds.has(qt.tagId)) errs.push(`question-tag tag "${qt.tagId}" does not exist`);
  }
  for (const qf of t.questionFacts) {
    if (!questionIds.has(qf.questionId)) errs.push(`question-fact question "${qf.questionId}" does not exist`);
    if (!observationIds.has(qf.observationId))
      errs.push(`question-fact observation "${qf.observationId}" does not exist`);
  }
  for (const q of t.questions) {
    const answers = t.questionFacts.filter((f) => f.questionId === q.id && f.role === 'answer');
    if (answers.length !== 1)
      errs.push(`question [${q.id}] needs exactly one answer observation, has ${answers.length}`);
    if (q.status === 'verified') {
      const obs = answers[0] && t.observations.find((o) => o.id === answers[0]?.observationId);
      if (!obs) errs.push(`question [${q.id}] is verified without an answer observation`);
      else if (obs.status !== 'corroborated')
        errs.push(`question [${q.id}] is verified but its answer is ${obs.status}`);
    }
  }
  return errs;
}
