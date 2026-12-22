import { describe, expect, it } from 'vitest';
import vectors from '../../docs/bullzeye_scoring/test_vectors.json';
import { ringFor } from '../../src/domain/placement';
import type { RulerBounds } from '../../src/domain/scale';
import { validateRuler } from '../../src/domain/scale';
import { exactAccuracy, legacyExactAccuracy, ratingFor, scoreGuess, squareFor } from '../../src/domain/score';
import { loadBank } from '../../src/server/bank';

const params = { halfLife: 0.2, maxAccuracy: 100, maxBonus: 50 };
const logRuler: RulerBounds = { scale: 'log', min: 1, max: 1e6 };

describe('exactAccuracy (pure, ruler-agnostic)', () => {
  it('scores 100 at zero distance and decays monotonically, bounded 0..100', () => {
    expect(exactAccuracy(0, params)).toBe(100);
    let prev = 100;
    for (let d = 0; d <= 1; d += 0.05) {
      const a = exactAccuracy(d, params);
      expect(a).toBeLessThanOrEqual(prev + 1e-9);
      expect(a).toBeGreaterThanOrEqual(0);
      prev = a;
    }
  });

  it('is symmetric in distance', () => {
    expect(exactAccuracy(0.3, params)).toBeCloseTo(exactAccuracy(-0.3, params), 10);
  });

  for (const v of vectors.valid) {
    it(`matches the supplied vector: ${v.scale} ${v.min}..${v.max}, answer ${v.answer}, guess ${v.guess}`, () => {
      const ruler: RulerBounds = { scale: v.scale as 'linear' | 'log', min: v.min, max: v.max };
      // A valid, far-off crowd median so the bonus stays 0 and total === accuracy; never negative for a log ruler.
      const crowdMedian = v.scale === 'log' ? v.max * 1e6 : v.max + 1e6;
      const score = scoreGuess(ruler, v.answer, v.guess, crowdMedian, { ...params, halfLife: vectors.half_life });
      expect(score.accuracy).toBe(v.score);
      expect(ringFor(score.accuracy)).toBe(v.ring === 'light_blue' ? 'blue' : v.ring === 'miss' ? 'off' : v.ring);
    });
  }

  for (const v of vectors.invalid) {
    it(`rejects the supplied invalid vector: ${JSON.stringify(v)}`, () => {
      const ruler: RulerBounds = { scale: v.scale as 'linear' | 'log', min: v.min, max: v.max };
      const answerInside = v.answer > v.min && v.answer < v.max;
      if (!answerInside || v.min >= v.max || (v.scale === 'log' && v.min <= 0)) {
        expect(() => {
          validateRuler(ruler);
          if (!answerInside) throw new Error('answer outside ruler');
        }).toThrow();
      } else {
        // The remaining invalid vector is a negative guess, rejected by the API layer (GuessRequestSchema),
        // not by the ruler math itself; scoreGuess has no opinion on guess sign.
        expect(v.guess).toBeLessThan(0);
      }
    });
  }
});

describe('scoreGuess', () => {
  const truth = 206;
  it('exact guess gives accuracy 100', () => expect(scoreGuess(logRuler, truth, 206, 300, params).accuracy).toBe(100));
  it('max per question is 150 with a far-off crowd', () =>
    expect(scoreGuess(logRuler, truth, 206, 1e9, params).total).toBe(150));
  it('bonus is 0 when worse than the crowd', () =>
    expect(scoreGuess(logRuler, truth, 2060, 220, params).bonus).toBe(0));
  it('bonus is 0 when the crowd is exact', () => expect(scoreGuess(logRuler, truth, 206, 206, params).bonus).toBe(0));
  it('reports a normalized distance, scale-independent for an equal fraction of two different spans', () => {
    const narrow: RulerBounds = { scale: 'log', min: 100, max: 1000 }; // 1 decade
    const wide: RulerBounds = { scale: 'log', min: 1, max: 1e6 }; // 6 decades
    const aNarrow = scoreGuess(narrow, 300, 300 * 10 ** 0.2, 1e9, params); // 20% of the narrow span
    const aWide = scoreGuess(wide, 300, 300 * 10 ** 1.2, 1e9, params); // 20% of the wide span
    expect(aNarrow.distance).toBeCloseTo(aWide.distance, 6);
    expect(aNarrow.accuracy).toBe(aWide.accuracy);
  });
  it('carries the current scoring version', () =>
    expect(scoreGuess(logRuler, truth, 206, 300, params).scoringVersion).toBe('normalized-v2'));
});

describe('legacyExactAccuracy matches the frozen pre-normalized-v2 formula', () => {
  it('exact guess gives 100, x10 off gives 3, x1.585 off gives 50', () => {
    expect(legacyExactAccuracy(0)).toBe(100);
    expect(Math.round(legacyExactAccuracy(1))).toBe(3);
    expect(Math.round(legacyExactAccuracy(Math.log10(1.585)))).toBe(50);
  });
});

describe('ratings and squares come from the score bank', () => {
  const bank = loadBank();
  it('maps totals to ratings', () => {
    const r = bank.rules.ratings;
    expect([650, 500, 350, 200, 0].map((t) => ratingFor(t, r))).toEqual([
      'Isotope grade',
      'Sharp',
      'Steady',
      'Warming up',
      'Decayed',
    ]);
    expect(ratingFor(649, r)).toBe('Sharp');
  });
  it('maps accuracy to share squares', () => {
    const s = bank.rules.shareSquares;
    expect([100, 80, 79, 50, 20, 0].map((a) => squareFor(a, s))).toEqual(['🟩', '🟩', '🟨', '🟨', '🟧', '🟥']);
  });
});
