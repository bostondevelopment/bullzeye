import { describe, it, expect } from 'vitest';
import bank from '../src/data/questions.json';
import type { Question } from '../src/types';
import { pickQuestions } from '../src/game/pick';
import { simulatedCrowd } from '../src/game/crowd';
import { validateBank } from '../src/data/validate';
import { puzzleNo, dayKey } from '../src/game/dates';

const B = bank as Question[];
describe('seed', () => {
  it('same seed -> same five questions and crowd', () => {
    const a = pickQuestions(B, '2026-12-16'), b = pickQuestions(B, '2026-12-16');
    expect(a.map(q => q.id)).toEqual(b.map(q => q.id));
    expect(a).toHaveLength(5);
    expect(new Set(a.map(q => q.id)).size).toBe(5);
    expect(simulatedCrowd(a[0], '2026-12-16')).toEqual(simulatedCrowd(b[0], '2026-12-16'));
  });
  it('different dates give different sets', () => {
    const sets = new Set<string>();
    for (let d = 1; d <= 20; d++) sets.add(pickQuestions(B, `2026-12-${String(d).padStart(2, '0')}`).map(q => q.id).join());
    expect(sets.size).toBeGreaterThan(15);
  });
  it('crowd is sane', () => {
    for (const q of B) {
      const c = simulatedCrowd(q, 'x');
      expect(c.lo).toBeLessThan(c.median); expect(c.median).toBeLessThan(c.hi);
    }
  });
});
describe('puzzleNo', () => {
  it('numbering', () => {
    expect(puzzleNo('2026-12-16')).toBe(1);
    expect(puzzleNo('2026-12-17')).toBe(2);
  });
  it('no off-by-one across DST changes', () => {
    expect(puzzleNo('2027-03-14') - puzzleNo('2027-03-13')).toBe(1);
    expect(puzzleNo('2027-11-07') - puzzleNo('2027-11-06')).toBe(1);
    expect(puzzleNo('2027-12-16')).toBe(366);
  });
  it('dayKey is local and offset-safe', () => {
    const now = new Date(2027, 2, 14, 0, 30); // US spring-forward day
    expect(dayKey(0, now)).toBe('2027-03-14');
    expect(dayKey(-1, now)).toBe('2027-03-13');
    expect(dayKey(1, now)).toBe('2027-03-15');
  });
});
describe('question bank', () => {
  it('passes validation', () => expect(validateBank(B)).toEqual([]));
  it('catches bad data', () => {
    const bad = { ...B[0], id: B[1].id, fact: '', e0: 3, e1: 2 } as Question;
    expect(validateBank([B[1], bad]).length).toBeGreaterThanOrEqual(3);
  });
});
