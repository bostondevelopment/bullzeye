import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { z } from 'zod';
import {
  CanonQuestionSchema,
  type CanonTables,
  EntitySchema,
  EntityTagSchema,
  MeasureSchema,
  ObservationSchema,
  QuestionFactSchema,
  QuestionTagSchema,
  SourceSchema,
  TagSchema,
  UnitSchema,
} from '../../../src/contracts/canon.ts';

/** Parses JSONL text. Blank lines are skipped. Errors name the file and line. */
export function parseJsonl(text: string, file: string): unknown[] {
  const rows: unknown[] = [];
  text.split('\n').forEach((line, i) => {
    if (line.trim() === '') return;
    try {
      rows.push(JSON.parse(line));
    } catch (e) {
      throw new Error(`${file}:${i + 1} is not valid JSON: ${(e as Error).message}`);
    }
  });
  return rows;
}

export function toJsonl(rows: readonly unknown[]): string {
  return rows.map((r) => JSON.stringify(r)).join('\n') + (rows.length ? '\n' : '');
}

/** Minimal RFC 4180 CSV: quoted fields, doubled quotes, CRLF or LF. First row is the header. */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i] as string;
    if (inQuotes) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') inQuotes = false;
      else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      if (row.some((f) => f !== '')) rows.push(row);
      row = [];
      field = '';
    } else field += c;
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    if (row.some((f) => f !== '')) rows.push(row);
  }
  const [header, ...body] = rows;
  if (!header) return [];
  return body.map((cells) => {
    const out: Record<string, string> = {};
    header.forEach((h, idx) => {
      out[h.trim()] = (cells[idx] ?? '').trim();
    });
    return out;
  });
}

function csvCell(v: string): string {
  return /[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

export function toCsv(header: readonly string[], rows: readonly Record<string, string>[]): string {
  const lines = [header.join(',')];
  for (const r of rows) lines.push(header.map((h) => csvCell(r[h] ?? '')).join(','));
  return `${lines.join('\n')}\n`;
}

async function readRows<S extends z.ZodType>(path: string, schema: S): Promise<z.infer<S>[]> {
  let text: string;
  try {
    text = await readFile(path, 'utf8');
  } catch {
    return [];
  }
  return parseJsonl(text, path).map((row, i) => {
    const parsed = schema.safeParse(row);
    if (!parsed.success) {
      const issues = parsed.error.issues.map((x) => `  ${x.path.join('.') || '(root)'}: ${x.message}`).join('\n');
      throw new Error(`${path} row ${i + 1}:\n${issues}`);
    }
    return parsed.data as z.infer<S>;
  });
}

async function writeRows(path: string, rows: readonly unknown[]): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, toJsonl(rows), 'utf8');
}

/** Table file names under a canon directory. */
export const CANON_FILES = {
  entities: 'entity.jsonl',
  measures: 'measure.jsonl',
  units: 'unit.csv',
  sources: 'source.jsonl',
  observations: 'observation.jsonl',
  tags: 'tag.jsonl',
  entityTags: 'entity_tag.jsonl',
  questions: 'question.jsonl',
  questionTags: 'question_tag.jsonl',
  questionFacts: 'question_fact.jsonl',
} as const;

/** Reads every canon table. A missing file is an empty table; a bad row throws with its line. */
export async function loadCanon(dir: string): Promise<CanonTables> {
  const unitText = await readFile(join(dir, CANON_FILES.units), 'utf8').catch(() => '');
  const units = parseCsv(unitText).map((row, i) => {
    const parsed = UnitSchema.safeParse({
      code: row.code,
      dimension: row.dimension,
      canonical: row.canonical,
      factor: Number(row.factor),
      offset: Number(row.offset || 0),
      synonyms: (row.synonyms ?? '')
        .split(';')
        .map((s) => s.trim())
        .filter((s) => s !== ''),
    });
    if (!parsed.success) throw new Error(`${CANON_FILES.units} row ${i + 2}: ${parsed.error.issues[0]?.message}`);
    return parsed.data;
  });
  const p = (name: keyof typeof CANON_FILES) => join(dir, CANON_FILES[name]);
  return {
    units,
    entities: await readRows(p('entities'), EntitySchema),
    measures: await readRows(p('measures'), MeasureSchema),
    sources: await readRows(p('sources'), SourceSchema),
    observations: await readRows(p('observations'), ObservationSchema),
    tags: await readRows(p('tags'), TagSchema),
    entityTags: await readRows(p('entityTags'), EntityTagSchema),
    questions: await readRows(p('questions'), CanonQuestionSchema),
    questionTags: await readRows(p('questionTags'), QuestionTagSchema),
    questionFacts: await readRows(p('questionFacts'), QuestionFactSchema),
  };
}

const sortById = <T extends { id: string }>(rows: T[]): T[] => [...rows].sort((a, b) => a.id.localeCompare(b.id));

/** Writes every canon table, sorted so diffs stay readable. */
export async function saveCanon(dir: string, t: CanonTables): Promise<void> {
  const p = (name: keyof typeof CANON_FILES) => join(dir, CANON_FILES[name]);
  await mkdir(dir, { recursive: true });
  await writeFile(
    p('units'),
    toCsv(
      ['code', 'dimension', 'canonical', 'factor', 'offset', 'synonyms'],
      [...t.units]
        .sort((a, b) => a.code.localeCompare(b.code))
        .map((u) => ({
          code: u.code,
          dimension: u.dimension,
          canonical: u.canonical,
          factor: String(u.factor),
          offset: String(u.offset),
          synonyms: u.synonyms.join(';'),
        })),
    ),
    'utf8',
  );
  await writeRows(p('entities'), sortById(t.entities));
  await writeRows(p('measures'), sortById(t.measures));
  await writeRows(p('sources'), sortById(t.sources));
  await writeRows(p('observations'), sortById(t.observations));
  await writeRows(p('tags'), sortById(t.tags));
  await writeRows(
    p('entityTags'),
    [...t.entityTags].sort((a, b) => `${a.entityId}${a.tagId}`.localeCompare(`${b.entityId}${b.tagId}`)),
  );
  await writeRows(p('questions'), sortById(t.questions));
  await writeRows(
    p('questionTags'),
    [...t.questionTags].sort((a, b) => `${a.questionId}${a.tagId}`.localeCompare(`${b.questionId}${b.tagId}`)),
  );
  await writeRows(
    p('questionFacts'),
    [...t.questionFacts].sort((a, b) => a.questionId.localeCompare(b.questionId)),
  );
}
