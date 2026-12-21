import { describe, it, expect } from 'vitest';
import { parseNum, words, verdict, tickLabel, fmt } from '../src/game/format';

describe('parseNum', () => {
  it.each([['1.2k', 1200], ['13.8b', 1.38e10], ['1,200', 1200], ['1200', 1200], ['3.5m', 3.5e6], ['1t', 1e12]])('%s', (s, v) =>
    expect(parseNum(s as string)).toBeCloseTo(v as number, 3));
  it('rejects junk and zero', () => {
    expect(parseNum('abc')).toBeNull();
    expect(parseNum('0')).toBeNull();
    expect(parseNum('')).toBeNull();
    expect(parseNum('-5')).toBeNull();
  });
});
describe('words', () => {
  it('billions', () => expect(words(13800000000)).toBe('approx 13.8 billion'));
  it('millions', () => expect(words(31536000)).toBe('approx 31.5 million'));
  it('small is empty', () => expect(words(500)).toBe(''));
  it('does not corrupt whole numbers', () => {
    expect(words(100e6)).toBe('approx 100 million');
    expect(words(10e9)).toBe('approx 10 billion');
    expect(words(1e6)).toBe('approx 1 million');
  });
});
describe('verdict', () => {
  it('spot on within 0.5%', () => expect(verdict(206.5, 206)).toBe('Spot on.'));
  it('percentage under x1.2', () => {
    expect(verdict(226.6, 206)).toBe('10% too high.');
    expect(verdict(185.4, 206)).toBe('10% too low.');
  });
  it('multiple otherwise', () => {
    expect(verdict(412, 206)).toBe('×2.0 too high.');
    expect(verdict(20.6, 206)).toBe('×10 too low.');
  });
});
describe('labels', () => {
  it('tickLabel', () => expect([0, 1, 3, 6, 9, 12].map(tickLabel)).toEqual(['1', '10', '1k', '1M', '1B', '1T']));
  it('fmt', () => expect(fmt(1234567)).toBe('1,234,567'));
});
