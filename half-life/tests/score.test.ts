import { describe, it, expect } from 'vitest';
import { score, ratingFor } from '../src/game/score';

describe('score', () => {
  const truth = 206;
  it('exact guess gives acc 100', () => expect(score(truth, 206, 300).acc).toBe(100));
  it('x1.585 off gives 50', () => {
    expect(score(truth, truth * 1.585, 300).acc).toBe(50);
    expect(score(truth, truth / 1.585, 300).acc).toBe(50);
  });
  it('x10 off gives 3', () => expect(score(truth, truth * 10, 300).acc).toBe(3));
  it('10% off gives 87', () => expect(score(truth, truth * 1.1, 300).acc).toBe(87));
  it('bonus is 0 when worse than the crowd', () => expect(score(truth, 2060, 220).bonus).toBe(0));
  it('bonus is 50 on an exact guess when ce > 0', () => expect(score(truth, 206, 300).bonus).toBe(50));
  it('bonus is 0 when ce = 0', () => expect(score(truth, 206, 206).bonus).toBe(0));
  it('max per question is 150', () => expect(score(truth, 206, 300).total).toBe(150));
  it('ratings', () => {
    expect([650, 500, 350, 200, 0].map(ratingFor)).toEqual(['Isotope grade', 'Sharp', 'Steady', 'Warming up', 'Decayed']);
    expect(ratingFor(649)).toBe('Sharp');
  });
});
