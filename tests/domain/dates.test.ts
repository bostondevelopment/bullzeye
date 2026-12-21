import { describe, expect, it } from 'vitest';
import { dayKey, isDateKey, puzzleNo, shiftKey } from '../../src/domain/dates';

describe('puzzleNo', () => {
  it('numbers from 2026-12-16', () => {
    expect(puzzleNo('2026-12-16')).toBe(1);
    expect(puzzleNo('2026-12-17')).toBe(2);
  });
  it('has no off-by-one across DST changes', () => {
    expect(puzzleNo('2027-03-14') - puzzleNo('2027-03-13')).toBe(1);
    expect(puzzleNo('2027-11-07') - puzzleNo('2027-11-06')).toBe(1);
    expect(puzzleNo('2027-12-16')).toBe(366);
  });
});

describe('dayKey and shiftKey', () => {
  it('dayKey is local and offset-safe across spring forward', () => {
    const now = new Date(2027, 2, 14, 0, 30);
    expect(dayKey(0, now)).toBe('2027-03-14');
    expect(dayKey(-1, now)).toBe('2027-03-13');
    expect(dayKey(1, now)).toBe('2027-03-15');
  });
  it('shiftKey crosses month and year', () => {
    expect(shiftKey('2027-01-01', -1)).toBe('2026-12-31');
    expect(shiftKey('2026-12-31', 1)).toBe('2027-01-01');
  });
  it('validates date keys', () => {
    expect(isDateKey('2026-12-20')).toBe(true);
    expect(isDateKey('20-12-2026')).toBe(false);
  });
});
