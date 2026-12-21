import type { UnitSystem } from '../contracts/banks';

/**
 * Converts a value between unit systems with the question's fixed unit factor.
 * `fromMetric` is the US-per-metric factor, so metric to US multiplies by it.
 */
export function convertBetween(value: number, from: UnitSystem, to: UnitSystem, fromMetric: number): number {
  if (from === to) return value;
  return to === 'us' ? value * fromMetric : value / fromMetric;
}
