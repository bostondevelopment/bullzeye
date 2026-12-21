import type { CrowdDTO } from '../contracts/api';
import { normal, rngFor } from './rng';

export interface CrowdModel {
  biasBase: number;
  biasPerHard: number;
  spreadBase: number;
  spreadPerHard: number;
}

/** Rounds to three significant figures. Used for what players type and see. */
export const sig3 = (v: number) => Number(v.toPrecision(3));

/**
 * Simulated crowd for one question. The same key always gives the same crowd.
 * A real crowd will replace this behind the same API shape.
 */
export function simulateCrowd(
  q: { id: string; hard: number; truth: number },
  key: string,
  model: CrowdModel,
): CrowdDTO {
  const r = rngFor(`crowd|${key}|${q.id}`);
  const bias = normal(r) * (model.biasBase + model.biasPerHard * q.hard);
  const sigma = model.spreadBase + model.spreadPerHard * q.hard;
  const m = Math.log10(q.truth) + bias;
  return {
    median: sig3(10 ** m),
    lo: 10 ** (m - 0.6745 * sigma),
    hi: 10 ** (m + 0.6745 * sigma),
  };
}
