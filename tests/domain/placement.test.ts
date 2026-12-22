import { describe, expect, it } from 'vitest';
import { verdict } from '../../src/domain/format';
import {
  BANDS,
  crowdLine,
  describeShot,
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
/** A one-decade ruler: `halfLife` (a fraction of the ruler) then equals the old absolute `halfLifeDecades`,
 * so this is the one span `verdict`'s fixed, ruler-independent SPOT_ON ratio still lines up with exactly. */
const oneDecadeRuler: RulerBounds = { scale: 'log', min: 100, max: 1000 };
const input = (over: Partial<ShotInput>): ShotInput => ({
  key: 'q',
  guess: 120,
  truth: 100,
  accuracy: 75,
  crowdAccuracy: 60,
  bonus: 10,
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

  it('rings agree with the share squares', () => {
    const square = { gold: 80, red: 80, blue: 50, navy: 20, white: 0, off: 0 } as const;
    for (let a = 0; a <= 100; a++) {
      expect(squareFor(a, rules.shareSquares)).toBe(squareFor(square[ringFor(a)], rules.shareSquares));
    }
  });
});

describe('perfect answers', () => {
  it('land on the exact centre with the biggest celebration', () => {
    const s = shotFor(input({ guess: 100, accuracy: 100, bonus: 50 }));
    expect([Math.abs(s.x), Math.abs(s.y), s.reaction, s.caption]).toEqual([0, 0, 'bull', 'Bullseye!']);
    expect(describeShot(s)).toContain('exact centre');
  });
  it('anything shown as 100 is perfect, and 99 is not', () => {
    expect(shotFor(input({ accuracy: 99.5 })).perfect).toBe(true);
    expect(shotFor(input({ accuracy: 99.49 })).reaction).toBe('inner');
  });
  it('"Spot on" is said only when 100 is shown, on a one-decade ruler', () => {
    for (let ratio = 1; ratio < 1.01; ratio += 0.0001) {
      const s = scoreGuess(oneDecadeRuler, 1000, 1000 * ratio, 1500, rules);
      expect(verdict(1000 * ratio, 1000) === 'Spot on.').toBe(s.accuracy === 100);
    }
  });
  it('a wide-span ruler can show 100 before the (ruler-independent) "Spot on" text agrees', () => {
    // Known, expected divergence: `verdict`'s SPOT_ON ratio is fixed, but `halfLife` is now a fraction of
    // the ruler, so a six-decade ruler accepts a much looser ratio as "100" than a one-decade ruler does.
    const ratio = 1.01;
    const wide = scoreGuess(ruler, 1000, 1000 * ratio, 1e9, rules);
    expect(wide.accuracy).toBe(100);
    expect(verdict(1000 * ratio, 1000)).not.toBe('Spot on.');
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
  it('is the same on every visit', () => expect(shotFor(input({}))).toEqual(shotFor(input({}))));
});

describe('the crowd ring', () => {
  it('a beaten crowd is always farther out than the arrow', () => {
    for (let c = 10; c < 100; c += 3) {
      for (let a = c + 0.5; a <= 100; a += 3) {
        const s = shotFor(input({ accuracy: a, crowdAccuracy: c }));
        expect(Math.hypot(s.x, s.y)).toBeLessThan(s.crowdRadius ?? 0);
      }
    }
  });
  it('is not drawn when the crowd median misses the target', () => {
    const s = shotFor(input({ accuracy: 8, crowdAccuracy: 5 }));
    expect(s.crowdRadius).toBeNull();
    expect(describeShot(s)).toContain('crowd median missed');
  });
  it('never says the crowd was closer when the arrow is inside the ring', () => {
    const s = shotFor(input({ accuracy: 60.1, crowdAccuracy: 60, bonus: 0 }));
    expect(s.crowd).toBe('level');
    expect(crowdLine(s)).toContain('level');
  });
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
      const s = scoreGuess(ruler, 100, 100 * ratio, 1e9, rules);
      expect(Math.round(exactAccuracy(s.distance ?? 0, rules))).toBe(s.accuracy);
    }
  });
});
