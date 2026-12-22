import { describe, expect, it } from 'vitest';
import answers from '../../data/answers.json';
import questions from '../../data/questions.json';
import scoring from '../../data/scoring.json';
import { placeRuler } from '../../src/domain/ruler';

const band = { minFraction: scoring.scoring.truthMinFraction, maxFraction: scoring.scoring.truthMaxFraction };
const position = (truth: number, r: { minExp: number; maxExp: number }) =>
  (Math.log10(truth) - r.minExp) / (r.maxExp - r.minExp);

describe('placeRuler', () => {
  it('always places the truth inside the band, for any truth and span', () => {
    for (let i = 0; i < 2000; i++) {
      const truth = 10 ** (i / 100 - 5);
      const span = 1 + (i % 6);
      const r = placeRuler(truth, span, `seed-${i}`, band);
      expect(r.maxExp - r.minExp).toBeCloseTo(span, 6);
      const p = position(truth, r);
      expect(p).toBeGreaterThanOrEqual(band.minFraction - 1e-5);
      expect(p).toBeLessThanOrEqual(band.maxFraction + 1e-5);
    }
  });

  it('is the same for the same seed and different for a different one', () => {
    expect(placeRuler(206, 3, 'day-1', band)).toEqual(placeRuler(206, 3, 'day-1', band));
    expect(placeRuler(206, 3, 'day-1', band)).not.toEqual(placeRuler(206, 3, 'day-2', band));
  });

  it('spreads the truth across the band rather than piling it in the middle', () => {
    const buckets = [0, 0, 0, 0, 0];
    for (let i = 0; i < 5000; i++) {
      const r = placeRuler(1000, 4, `spread-${i}`, band);
      const p = position(1000, r);
      const b = Math.min(4, Math.floor(((p - band.minFraction) / (band.maxFraction - band.minFraction)) * 5));
      buckets[b] = (buckets[b] ?? 0) + 1;
    }
    for (const n of buckets) expect(n / 5000).toBeGreaterThan(0.15);
  });

  it('the shipped spans fit the answers for every question and system', () => {
    for (const q of questions.questions) {
      for (const [system, pres] of Object.entries(q.presentations)) {
        const truth = answers.answers.find((a) => a.id === q.id)?.truths[system as 'metric' | 'us']?.value;
        if (!truth) continue;
        const r = placeRuler(truth, pres.span, `${q.id}-${system}`, band);
        expect(position(truth, r)).toBeGreaterThanOrEqual(band.minFraction - 1e-5);
      }
    }
  });
});
