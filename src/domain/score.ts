import type { ScoreDTO } from '../contracts/api';
import { type RulerBounds, toPosition } from './scale';

export interface ScoringParams {
  halfLife: number;
  maxAccuracy: number;
  maxBonus: number;
}

/** A receipt from before normalized scoring shipped. Frozen: never read from live config. */
export const LEGACY_SCORING = { halfLifeDecades: 0.2, maxAccuracy: 100 };

export const SCORING_VERSION = 'normalized-v2';

/**
 * Accuracy before rounding, 0 to `maxAccuracy`. `distance` is a position error, 0 at the answer's own
 * spot on the ruler and 1 at the far end, however the ruler's min/max/scale are presented.
 * Pure and ruler-agnostic, so a 20% miss scores the same whether the ruler is linear or log, narrow or wide.
 */
export function exactAccuracy(distance: number, params: Pick<ScoringParams, 'halfLife' | 'maxAccuracy'>): number {
  return params.maxAccuracy * 0.5 ** (Math.abs(distance) / params.halfLife);
}

/** Legacy (pre-normalized-v2) unrounded accuracy from a decades error, for rendering old stored receipts. */
export function legacyExactAccuracy(errorDecades: number): number {
  return LEGACY_SCORING.maxAccuracy * 0.5 ** (Math.abs(errorDecades) / LEGACY_SCORING.halfLifeDecades);
}

/** What `scoreGuess` always fills in, as opposed to the wire type, where they are optional for old receipts. */
export type FreshScoreDTO = Omit<
  ScoreDTO,
  'distance' | 'crowdDistance' | 'exactAccuracy' | 'exactCrowdAccuracy' | 'scoringVersion'
> & {
  distance: number;
  crowdDistance: number;
  exactAccuracy: number;
  exactCrowdAccuracy: number;
  scoringVersion: string;
};

/**
 * Scores one guess against a specific ruler. Accuracy halves every `halfLife` fraction of the ruler's width.
 * Bonus is earned for landing closer to the truth's position than the crowd median's.
 */
export function scoreGuess(
  ruler: RulerBounds,
  truth: number,
  guess: number,
  crowdMedian: number,
  params: ScoringParams,
): FreshScoreDTO {
  const pTruth = toPosition(truth, ruler);
  const distance = Math.abs(toPosition(guess, ruler) - pTruth);
  const crowdDistance = Math.abs(toPosition(crowdMedian, ruler) - pTruth);
  const exact = exactAccuracy(distance, params);
  const exactCrowd = exactAccuracy(crowdDistance, params);
  const accuracy = Math.round(exact);
  const share = crowdDistance > 0 ? Math.max(0, Math.min(1, 1 - distance / crowdDistance)) : 0;
  const bonus = crowdDistance > 0 ? Math.round(params.maxBonus * share) : 0;
  return {
    accuracy,
    bonus,
    total: accuracy + bonus,
    distance,
    crowdDistance,
    exactAccuracy: exact,
    exactCrowdAccuracy: exactCrowd,
    scoringVersion: SCORING_VERSION,
  };
}

/** Ratings are ordered highest first. Returns the first whose minimum the total meets. */
export function ratingFor(total: number, ratings: ReadonlyArray<{ minTotal: number; label: string }>): string {
  return ratings.find((r) => total >= r.minTotal)?.label ?? '';
}

export function squareFor(accuracy: number, squares: ReadonlyArray<{ minAccuracy: number; square: string }>): string {
  return squares.find((s) => accuracy >= s.minAccuracy)?.square ?? '';
}
