import { describe, expect, it } from 'vitest';
import questions from '../../data/questions.json';
import { QuestionBankSchema } from '../../src/contracts/banks';
import { edge, fmt, parseNum, tickLabel, words } from '../../src/domain/format';

describe('parseNum', () => {
  it.each([
    ['1.2k', 1200],
    ['13.8b', 1.38e10],
    ['1,200', 1200],
    ['1200', 1200],
    ['3.5m', 3.5e6],
    ['1t', 1e12],
    ['1,000,000', 1e6],
    ['100,000,000', 1e8],
    ['1.2 k', 1200],
    ['1K', 1000],
    ['1_000', 1000],
    ['.5', 0.5],
    ['0.5k', 500],
  ])('%s', (s, v) => expect(parseNum(s)).toBeCloseTo(v, 3));

  it('rejects junk, zero, negatives and malformed grouping', () => {
    for (const s of ['abc', '0', '', '-5', '1.', '1..2', '1,2k', '12,34', '1,0000', '$5,000', '+5']) {
      expect(parseNum(s)).toBeNull();
    }
  });

  it.each([
    ['1million', 1e6],
    ['1 million', 1e6],
    ['1.7 million', 1.7e6],
    ['1mil', 1e6],
    ['5 mil', 5e6],
    ['2billion', 2e9],
    ['2 bil', 2e9],
    ['3 thousand', 3e3],
    ['1trillion', 1e12],
    ['1 tril', 1e12],
  ])('spelled-out magnitude: %s', (s, v) => expect(parseNum(s)).toBeCloseTo(v, 3));

  it.each([
    ['1e6', 1e6],
    ['1.2e3', 1200],
  ])('scientific notation: %s', (s, v) => expect(parseNum(s)).toBeCloseTo(v, 3));

  it('tolerates the unit already shown on screen', () => {
    expect(parseNum('50 states', 'states')).toBe(50);
    expect(parseNum('39400count', 'count')).toBe(39400);
    expect(parseNum('10 km', 'km')).toBe(10);
    expect(parseNum('10 kilometers', 'km')).toBe(10);
    expect(parseNum('5 miles', 'mi')).toBe(5);
    expect(parseNum('6 feet', 'ft')).toBe(6);
    expect(parseNum('30 years', 'years')).toBe(30);
    expect(parseNum('45 sec', 'seconds')).toBe(45);
  });

  it('still rejects a unit that does not match the question', () => {
    expect(parseNum('1 inch', 'km')).toBeNull();
    expect(parseNum('2 cm', 'ft')).toBeNull();
  });

  it('on a meters question, a bare "m" reads as the unit, never as x1,000,000', () => {
    expect(parseNum('828m', 'm')).toBe(828);
    expect(parseNum('828 meters', 'm')).toBe(828);
    expect(parseNum('5m', 'm/s')).toBe(5);
    // the full word still works for a real x1,000,000 on a meters question
    expect(parseNum('5 million', 'm')).toBe(5e6);
    expect(parseNum('5mil', 'm')).toBe(5e6);
    expect(parseNum('5k', 'm')).toBe(5000);
    // off a meters question, the letter still means x1,000,000 as before
    expect(parseNum('5m')).toBe(5e6);
    expect(parseNum('5m', 'count')).toBe(5e6);
  });

  describe('every unit the shipped bank actually uses', () => {
    const bank = QuestionBankSchema.parse(questions);
    const units = new Set<string>();
    for (const q of bank.questions) {
      units.add(q.presentations.metric.unit);
      if (q.presentations.us) units.add(q.presentations.us.unit);
    }
    // A canary: if this ever shrinks to zero, the bank changed shape and the loop below is testing nothing.
    it('found at least one unit to check', () => expect(units.size).toBeGreaterThan(0));

    it.each([...units].sort())('%s: a plain number is unaffected by the unit', (unit) => {
      expect(parseNum('42', unit)).toBe(42);
    });

    it.each([...units].sort())('%s: typing the unit back does not corrupt the value', (unit) => {
      expect(parseNum(`42${unit}`, unit)).toBe(42);
      expect(parseNum(`42 ${unit}`, unit)).toBe(42);
    });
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

describe('labels and ruler', () => {
  it('tickLabel', () => expect([0, 1, 3, 6, 9, 12].map(tickLabel)).toEqual(['1', '10', '1k', '1M', '1B', '1T']));
  it('fmt', () => expect(fmt(1234567)).toBe('1,234,567'));
  it('edge nudges labels near the ends', () => {
    expect(edge(0.05)).toBe(' l');
    expect(edge(0.95)).toBe(' r');
    expect(edge(0.5)).toBe('');
  });
});

describe('dollar answers', () => {
  it('accepts a leading $ on a dollar question only', () => {
    expect(parseNum('$1.7b', 'dollars')).toBe(1.7e9);
    expect(parseNum('$44,600,000', 'dollars')).toBe(44_600_000);
    expect(parseNum('$5', 'm')).toBeNull();
  });
});

describe('units of two words', () => {
  it('accepts the unit typed back, as it does for one word', () => {
    expect(parseNum('76 hot dogs', 'hot dogs')).toBe(76);
    expect(parseNum('35k Big Macs', 'Big Macs')).toBe(35_000);
    expect(parseNum('76 cats', 'hot dogs')).toBeNull();
  });
});
