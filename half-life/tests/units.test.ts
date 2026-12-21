import { describe, it, expect } from 'vitest';
import bank from '../src/data/questions.json';
import us from '../src/data/us.json';
import type { Question, Variant } from '../src/types';
import { attachUs, convertValue, viewOf, withSystem } from '../src/game/units';
import { validateBank } from '../src/data/validate';
import { score } from '../src/game/score';

const BANK = attachUs(bank as Question[], us as Record<string, Variant>);
const byId = (id: string) => BANK.find(q => q.id === id)!;

describe('unit bank', () => {
  it('every US variant points at a real question', () => {
    const ids = new Set(BANK.map(q => q.id));
    for (const id of Object.keys(us)) expect(ids.has(id), id).toBe(true);
  });
  it('the whole bank passes validation in both systems', () => {
    expect(validateBank(BANK)).toEqual([]);
  });
  it('metric view is the base question', () => {
    expect(viewOf(byId('burj'), 'metric')).toBe(byId('burj'));
  });
  it('US view swaps prompt, unit, truth and ruler', () => {
    const v = viewOf(byId('burj'), 'us');
    expect(v.unit).toBe('ft');
    expect(v.truth).toBe(2717);
    expect(v.prompt).toContain('feet');
  });
  it('questions without a US variant look the same in both systems', () => {
    expect(viewOf(byId('bones'), 'us').unit).toBe('bones');
    expect(viewOf(byId('bones'), 'us').truth).toBe(206);
  });
});

describe('convertValue', () => {
  it('converts metric to US with the question ratio', () => {
    expect(convertValue(828, byId('burj'), 'metric', 'us')).toBeCloseTo(2717, 0);
  });
  it('round-trips', () => {
    const q = byId('everest');
    expect(convertValue(convertValue(500, q, 'metric', 'us'), q, 'us', 'metric')).toBeCloseTo(500, 6);
  });
  it('leaves questions without a variant alone', () => {
    expect(convertValue(206, byId('bones'), 'metric', 'us')).toBe(206);
  });
});

describe('scoring across systems', () => {
  it('a guess scores the same in both systems', () => {
    const q = byId('everest');
    const v = viewOf(q, 'us');
    const f = (x: number) => convertValue(x, q, 'metric', 'us');
    expect(score(v.truth, f(8000), f(9000)).acc).toBe(score(q.truth, 8000, 9000).acc);
    expect(score(v.truth, f(8000), f(9000)).bonus).toBe(score(q.truth, 8000, 9000).bonus);
  });
  it('withSystem re-expresses a result and keeps its score', () => {
    const b = byId('burj');
    const metric = { q: b, base: b, index: 0, sys: 'metric' as const, guess: 828, crowd: { median: 900, lo: 800, hi: 1000 },
      ...score(b.truth, 828, 900) };
    const usCrowd = { median: convertValue(900, b, 'metric', 'us'), lo: 0, hi: 0 };
    const r = withSystem(metric, 'us', usCrowd);
    expect(r.sys).toBe('us');
    expect(r.q.unit).toBe('ft');
    expect(r.guess).toBeCloseTo(2717, 0);
    expect(r.acc).toBe(metric.acc);
    expect(r.total).toBe(metric.total);
  });
});
