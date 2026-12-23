import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadCanon, parseCsv, parseJsonl, saveCanon, toCsv } from '../../scripts/pipeline/lib/files.ts';
import { type CanonTables, checkCanon } from '../../src/contracts/canon.ts';

function emptyTables(): CanonTables {
  return {
    entities: [],
    measures: [],
    units: [],
    sources: [],
    observations: [],
    tags: [],
    entityTags: [],
    questions: [],
    questionTags: [],
    questionFacts: [],
  };
}

const source = {
  id: 'wd-burj',
  title: 'Burj Khalifa',
  publisher: 'Wikidata',
  url: 'https://www.wikidata.org/wiki/Q12345',
  kind: 'database',
  tier: 'primary',
  licence: 'CC0-1.0',
  retrievedAt: '2026-12-21',
} as const;

function tablesWithOneFact(): CanonTables {
  const t = emptyTables();
  t.units = [{ code: 'm', dimension: 'length', canonical: 'm', factor: 1, offset: 0, synonyms: [] }];
  t.measures = [{ id: 'height', name: 'height', dimension: 'length', canonicalUnit: 'm' }];
  t.entities = [{ id: 'burj-khalifa', kind: 'building', label: 'Burj Khalifa', extIds: [] }];
  t.sources = [{ ...source }];
  t.observations = [
    {
      id: 'burj-height',
      entityId: 'burj-khalifa',
      measureId: 'height',
      value: 828,
      valueAsStated: '828 m',
      unitAsStated: 'm',
      sourceId: 'wd-burj',
      locator: 'Q12345 P2048 statement',
      status: 'corroborated',
    },
  ];
  t.questions = [
    {
      id: 'burj',
      kind: 'quantity',
      status: 'verified',
      short: 'Burj Khalifa',
      hard: 0.5,
      span: 4,
      metric: { prompt: 'How tall is the Burj Khalifa, in metres?', unit: 'm' },
    },
  ];
  t.questionFacts = [{ questionId: 'burj', observationId: 'burj-height', role: 'answer' }];
  return t;
}

describe('CSV', () => {
  it('round-trips quoted fields, commas and quotes', () => {
    const rows = [{ a: 'x,y', b: 'say "hi"', c: 'plain' }];
    const text = toCsv(['a', 'b', 'c'], rows);
    expect(parseCsv(text)).toEqual(rows);
  });

  it('reads CRLF and skips blank lines', () => {
    expect(parseCsv('code,factor\r\nm,1\r\n\r\nft,0.3048\r\n')).toEqual([
      { code: 'm', factor: '1' },
      { code: 'ft', factor: '0.3048' },
    ]);
  });
});

describe('JSONL', () => {
  it('names the file and line of a bad row', () => {
    expect(() => parseJsonl('{"a":1}\n{bad\n', 'x.jsonl')).toThrow(/x\.jsonl:2/);
  });
});

describe('checkCanon', () => {
  it('passes a consistent fact with a corroborated answer', () => {
    expect(checkCanon(tablesWithOneFact())).toEqual([]);
  });

  it('flags a dangling entity reference', () => {
    const t = tablesWithOneFact();
    t.observations[0] = { ...t.observations[0]!, entityId: 'nobody' };
    expect(checkCanon(t).join('\n')).toMatch(/entity "nobody" does not exist/);
  });

  it('flags a unit that does not match the measure dimension', () => {
    const t = tablesWithOneFact();
    t.units.push({ code: 'kg', dimension: 'mass', canonical: 'kg', factor: 1, offset: 0, synonyms: [] });
    t.observations[0] = { ...t.observations[0]!, unitAsStated: 'kg' };
    expect(checkCanon(t).join('\n')).toMatch(/does not match measure height/);
  });

  it('refuses a verified question whose answer is not corroborated', () => {
    const t = tablesWithOneFact();
    t.observations[0] = { ...t.observations[0]!, status: 'candidate' };
    expect(checkCanon(t).join('\n')).toMatch(/verified but its answer is candidate/);
  });

  it('requires exactly one answer per question', () => {
    const t = tablesWithOneFact();
    t.questionFacts.push({ questionId: 'burj', observationId: 'burj-height', role: 'answer' });
    expect(checkCanon(t).join('\n')).toMatch(/exactly one answer observation, has 2/);
  });

  it('flags a duplicated id', () => {
    const t = tablesWithOneFact();
    t.entities.push({ ...t.entities[0]! });
    expect(checkCanon(t).join('\n')).toMatch(/entity \[burj-khalifa\] is duplicated/);
  });
});

describe('save and load', () => {
  it('round-trips every table through files', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'canon-'));
    const t = tablesWithOneFact();
    await saveCanon(dir, t);
    const back = await loadCanon(dir);
    expect(back.observations).toEqual(t.observations);
    expect(back.units).toEqual(t.units);
    expect(checkCanon(back)).toEqual([]);
  });

  it('loads the committed seed tables without errors', async () => {
    const t = await loadCanon('data/canon');
    expect(t.units.length).toBeGreaterThan(0);
    expect(t.measures.length).toBeGreaterThan(0);
    expect(checkCanon(t)).toEqual([]);
  });
});
