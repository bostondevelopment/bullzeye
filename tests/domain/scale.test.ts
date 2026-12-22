import { describe, expect, it } from 'vitest';
import { fromPosition, type RulerBounds, toPosition, validateRuler } from '../../src/domain/scale';

describe('validateRuler', () => {
  it('accepts a sensible linear or log ruler', () => {
    expect(() => validateRuler({ scale: 'linear', min: -100, max: 100 })).not.toThrow();
    expect(() => validateRuler({ scale: 'log', min: 1, max: 1e6 })).not.toThrow();
  });
  it('rejects min >= max', () => {
    expect(() => validateRuler({ scale: 'linear', min: 10, max: 10 })).toThrow();
    expect(() => validateRuler({ scale: 'linear', min: 10, max: 5 })).toThrow();
  });
  it('rejects a non-positive log min', () => {
    expect(() => validateRuler({ scale: 'log', min: 0, max: 100 })).toThrow();
    expect(() => validateRuler({ scale: 'log', min: -5, max: 100 })).toThrow();
  });
  it('rejects non-finite bounds', () => {
    expect(() => validateRuler({ scale: 'linear', min: 0, max: Number.POSITIVE_INFINITY })).toThrow();
    expect(() => validateRuler({ scale: 'linear', min: Number.NaN, max: 1 })).toThrow();
  });
  it('a negative linear range (e.g. a temperature-like question) is valid', () => {
    expect(() => validateRuler({ scale: 'linear', min: -40, max: -10 })).not.toThrow();
  });
});

describe('toPosition / fromPosition', () => {
  const cases: RulerBounds[] = [
    { scale: 'linear', min: 0, max: 100 },
    { scale: 'linear', min: -100, max: 100 },
    { scale: 'linear', min: 5000, max: 10000 },
    { scale: 'log', min: 1, max: 1e6 },
    { scale: 'log', min: 10, max: 1_000_000 },
  ];

  it('maps the endpoints to 0 and 1', () => {
    for (const r of cases) {
      expect(toPosition(r.min, r)).toBeCloseTo(0, 9);
      expect(toPosition(r.max, r)).toBeCloseTo(1, 9);
    }
  });

  it('round-trips value -> position -> value', () => {
    for (const r of cases) {
      for (const p of [0, 0.1, 0.37, 0.5, 0.82, 1]) {
        const v = fromPosition(p, r);
        expect(toPosition(v, r)).toBeCloseTo(p, 9);
      }
    }
  });

  it('is not clamped past either end', () => {
    const r: RulerBounds = { scale: 'linear', min: 0, max: 100 };
    expect(toPosition(-50, r)).toBeCloseTo(-0.5, 9);
    expect(toPosition(150, r)).toBeCloseTo(1.5, 9);
  });

  it('matches the supplied test vectors directly (log and linear)', () => {
    const log: RulerBounds = { scale: 'log', min: 10, max: 1_000_000 };
    expect(toPosition(1000, log)).toBeCloseTo(0.4, 9);
    expect(toPosition(10000, log)).toBeCloseTo(0.6, 9);
    const lin: RulerBounds = { scale: 'linear', min: -100, max: 100 };
    expect(toPosition(0, lin)).toBeCloseTo(0.5, 9);
    expect(toPosition(40, lin)).toBeCloseTo(0.7, 9);
  });

  it('agrees for an equal fraction regardless of a log ruler width', () => {
    const narrow: RulerBounds = { scale: 'log', min: 100, max: 1000 };
    const wide: RulerBounds = { scale: 'log', min: 1, max: 1e6 };
    expect(toPosition(fromPosition(0.2, narrow), narrow)).toBeCloseTo(0.2, 9);
    expect(toPosition(fromPosition(0.2, wide), wide)).toBeCloseTo(0.2, 9);
  });
});
