import type { CrowdResult, Question } from '../types';
import { normal, rngFor } from './rng';

/** v2 swaps this for a real backend without touching the views. */
export interface CrowdSource {
  get(q: Question, seed: string): Promise<CrowdResult>;
}

export const sig3 = (v: number) => Number(v.toPrecision(3));

export function simulatedCrowd(q: Question, seed: string): CrowdResult {
  const r = rngFor('crowd|' + seed + '|' + q.id);
  const bias = normal(r) * (0.08 + 0.3 * q.hard);
  const sigma = 0.18 + 0.35 * q.hard;
  const m = Math.log10(q.truth) + bias;
  return {
    median: sig3(Math.pow(10, m)),
    lo: Math.pow(10, m - 0.6745 * sigma),
    hi: Math.pow(10, m + 0.6745 * sigma),
  };
}

export const SimulatedCrowd: CrowdSource = {
  get: async (q, seed) => simulatedCrowd(q, seed),
};
