import { describe, expect, it } from 'vitest';
import { ratingFor, scoreGuess, squareFor } from '../../src/domain/score';
import { loadBank } from '../../src/server/bank';

const rules = { halfLifeDecades: 0.2, maxAccuracy: 100, maxBonus: 50 };
const truth = 206;

describe('scoreGuess', () => {
  it('exact guess gives accuracy 100', () => expect(scoreGuess(truth, 206, 300, rules).accuracy).toBe(100));
  it('x1.585 off gives 50', () => {
    expect(scoreGuess(truth, truth * 1.585, 300, rules).accuracy).toBe(50);
    expect(scoreGuess(truth, truth / 1.585, 300, rules).accuracy).toBe(50);
  });
  it('x10 off gives 3', () => expect(scoreGuess(truth, truth * 10, 300, rules).accuracy).toBe(3));
  it('10% off gives 87', () => expect(scoreGuess(truth, truth * 1.1, 300, rules).accuracy).toBe(87));
  it('bonus is 0 when worse than the crowd', () => expect(scoreGuess(truth, 2060, 220, rules).bonus).toBe(0));
  it('bonus is 50 on an exact guess when the crowd is off', () =>
    expect(scoreGuess(truth, 206, 300, rules).bonus).toBe(50));
  it('bonus is 0 when the crowd is exact', () => expect(scoreGuess(truth, 206, 206, rules).bonus).toBe(0));
  it('max per question is 150', () => expect(scoreGuess(truth, 206, 300, rules).total).toBe(150));
  it('reports error in decades', () =>
    expect(scoreGuess(truth, truth * 10, 300, rules).errorDecades).toBeCloseTo(1, 6));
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
