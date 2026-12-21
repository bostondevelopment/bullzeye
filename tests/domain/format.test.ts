import { describe, expect, it } from 'vitest';
import { edge, fmt, parseNum, rulerPosition, tickLabel, verdict, words } from '../../src/domain/format';

describe('parseNum', () => {
  it.each([
    ['1.2k', 1200],
    ['13.8b', 1.38e10],
    ['1,200', 1200],
    ['1200', 1200],
    ['3.5m', 3.5e6],
    ['1t', 1e12],
  ])('%s', (s, v) => expect(parseNum(s)).toBeCloseTo(v, 3));
  it('rejects junk, zero and negatives', () => {
    for (const s of ['abc', '0', '', '-5']) expect(parseNum(s)).toBeNull();
  });
});

describe('words', () => {
  it('billions', () => expect(words(13800000000)).toBe('approx 13.8 billion'));
  it('millions', () => expect(words(31536000)).toBe('approx 31.5 million'));
  it('small values are empty', () => expect(words(500)).toBe(''));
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

describe('labels and ruler', () => {
  it('tickLabel', () => expect([0, 1, 3, 6, 9, 12].map(tickLabel)).toEqual(['1', '10', '1k', '1M', '1B', '1T']));
  it('fmt', () => expect(fmt(1234567)).toBe('1,234,567'));
  it('rulerPosition clamps to 0..1', () => {
    expect(rulerPosition(1, 0, 4)).toBe(0);
    expect(rulerPosition(1e4, 0, 4)).toBe(1);
    expect(rulerPosition(100, 0, 4)).toBeCloseTo(0.5, 6);
  });
  it('edge nudges labels near the ends', () => {
    expect(edge(0.05)).toBe(' l');
    expect(edge(0.95)).toBe(' r');
    expect(edge(0.5)).toBe('');
  });
});
