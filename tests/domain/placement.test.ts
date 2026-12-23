import { describe, expect, it } from 'vitest';
import {
  BANDS,
  describeShot,
  OFF_FAR,
  offByText,
  RIM,
  radiusFor,
  ringFor,
  roundingNote,
  type ShotInput,
  shotFor,
} from '../../src/domain/placement';
import type { RulerBounds } from '../../src/domain/scale';
import { exactAccuracy, scoreGuess, squareFor } from '../../src/domain/score';
import { loadBank } from '../../src/server/bank';

const { rules } = loadBank();
const ruler: RulerBounds = { scale: 'log', min: 1, max: 1e6 };
const input = (over: Partial<ShotInput>): ShotInput => ({
  key: 'q',
  guess: 120,
  truth: 100,
  accuracy: 75,
  ...over,
});

describe('ring boundaries', () => {
  it.each([
    [100, 'gold'],
    [90, 'gold'],
    [89.999, 'red'],
    [80, 'red'],
    [79.999, 'blue'],
    [50, 'blue'],
    [49.999, 'navy'],
    [20, 'navy'],
    [19.999, 'white'],
    [10, 'white'],
    [9.999, 'off'],
    [0, 'off'],
  ] as const)('accuracy %d is %s', (accuracy, ring) => expect(ringFor(accuracy)).toBe(ring));

  it('the arrow is drawn inside the ring it is named after', () => {
    for (let a = 0; a <= 100; a += 0.05) {
      const r = radiusFor(a);
      const band = BANDS.find((b) => b.ring === ringFor(a));
      if (!band) {
        expect(r).toBeGreaterThan(RIM);
        continue;
      }
      expect(r).toBeGreaterThanOrEqual(band.inner);
      expect(r).toBeLessThan(band.outer);
    }
  });

  it('a closer guess never lands farther out', () => {
    for (let a = 0.05; a <= 100; a += 0.05) expect(radiusFor(a)).toBeLessThanOrEqual(radiusFor(a - 0.05));
  });

  it('rings agree with the share squares, except a perfect 100 gets its own bullseye', () => {
    const representative = { gold: 95, red: 85, blue: 60, navy: 30, white: 15, off: 5 } as const;
    for (let a = 0; a < 100; a++) {
      expect(squareFor(a, rules.shareSquares)).toBe(squareFor(representative[ringFor(a)], rules.shareSquares));
    }
    expect(squareFor(100, rules.shareSquares)).not.toBe(squareFor(99, rules.shareSquares));
  });
});

describe('perfect answers', () => {
  it('land on the exact centre with the biggest celebration', () => {
    const s = shotFor(input({ guess: 100, accuracy: 100 }));
    expect([Math.abs(s.x), Math.abs(s.y), s.reaction, s.caption]).toEqual([0, 0, 'bull', 'Bullseye!']);
    expect(describeShot(s)).toContain('exact centre');
  });
  it('anything shown as 100 is perfect, and 99 is not', () => {
    expect(shotFor(input({ accuracy: 99.5 })).perfect).toBe(true);
    expect(shotFor(input({ accuracy: 99.49 })).reaction).toBe('inner');
  });
  it('"Dead center" depends only on accuracy, never on the ruler or the raw numbers', () => {
    // Unlike the old ratio-based wording, the same accuracy always says the same thing,
    // on a cramped ruler or a sprawling one, since it never looks at guess/truth directly.
    const narrow = scoreGuess({ scale: 'log', min: 100, max: 1000 }, 1000, 1001, rules);
    const wide = scoreGuess(ruler, 1000, 1000.000001, rules);
    expect(narrow.accuracy).toBe(100);
    expect(wide.accuracy).toBe(100);
    expect(offByText(narrow.accuracy, true)).toBe('Dead center');
    expect(offByText(wide.accuracy, true)).toBe('Dead center');
  });
});

describe('offByText', () => {
  it('never mentions a number or a ratio', () => {
    for (const accuracy of [100, 95, 85, 60, 30, 15, 5]) {
      for (const high of [true, false]) expect(offByText(accuracy, high)).not.toMatch(/[0-9%×]/);
    }
  });
  it('says which way it flew, except when it is dead center', () => {
    expect(offByText(100, true)).toBe('Dead center');
    expect(offByText(100, false)).toBe('Dead center');
    expect(offByText(60, true)).not.toBe(offByText(60, false));
  });
  it('gets more alarmed the farther off it is', () => {
    const order = [95, 85, 60, 30, 15, 5].map((a) => offByText(a, true));
    expect(new Set(order).size).toBe(order.length);
  });
});

describe('reactions', () => {
  it.each([
    [100, 'bull'],
    [95, 'inner'],
    [85, 'strong'],
    [60, 'outer'],
    [35, 'edge'],
    [15, 'edge'],
    [5, 'miss'],
  ] as const)('accuracy %d gets %s', (accuracy, reaction) =>
    expect(shotFor(input({ accuracy })).reaction).toBe(reaction),
  );
});

describe('direction', () => {
  it('too high lands above, too low lands below', () => {
    for (const accuracy of [95, 60, 30, 5]) {
      expect(shotFor(input({ guess: 150, accuracy })).y).toBeLessThan(0);
      expect(shotFor(input({ guess: 60, accuracy })).y).toBeGreaterThan(0);
    }
  });
  it('misses say which way they went', () => {
    expect(describeShot(shotFor(input({ guess: 1e4, accuracy: 5 })))).toContain('missed the target, flying over');
    expect(describeShot(shotFor(input({ guess: 1, accuracy: 5 })))).toContain('missed the target, dropping below');
  });
  it('no answer is the furthest miss there is, whatever the accuracy says', () => {
    const s = shotFor(input({ guess: null, accuracy: 0 }));
    expect(s).toMatchObject({ ring: 'off', reaction: 'miss', noAnswer: true, offBy: 'No answer' });
    expect(Math.hypot(s.x, s.y)).toBeCloseTo(OFF_FAR);
    expect(describeShot(s)).toContain('no answer');
    expect(shotFor(input({ accuracy: 0 })).noAnswer).toBe(false);
  });
  it('is the same on every visit', () => expect(shotFor(input({}))).toEqual(shotFor(input({}))));
});

describe('rounding', () => {
  it('explains a score that rounds up into the next ring', () => {
    expect(roundingNote(79.6)).toBe('Accuracy was 79.6, rounded up to 80, so the arrow is in the light blue ring.');
    expect(roundingNote(79.99)).toContain('79.9');
    expect(roundingNote(9.7)).toContain('off the target');
  });
  it('stays quiet otherwise', () => {
    for (const a of [100, 99.7, 90, 80.4, 79.4, 50, 20.2, 3]) expect(roundingNote(a)).toBeNull();
  });
  it('the exact accuracy rounds to the scored accuracy', () => {
    for (let ratio = 1; ratio < 30; ratio *= 1.07) {
      const s = scoreGuess(ruler, 100, 100 * ratio, rules);
      expect(Math.round(exactAccuracy(s.distance ?? 0, rules))).toBe(s.accuracy);
    }
  });
});
