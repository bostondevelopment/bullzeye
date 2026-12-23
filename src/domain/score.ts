import type { ScoreDTO } from '../contracts/api';
import { type RulerBounds, toPosition } from './scale';

export interface ScoringParams {
  halfLife: number;
  maxAccuracy: number;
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
export type FreshScoreDTO = Omit<ScoreDTO, 'distance' | 'exactAccuracy' | 'scoringVersion'> & {
  distance: number;
  exactAccuracy: number;
  scoringVersion: string;
};

/** A question nobody answered: nothing at all, and no distance, because there was no guess to measure from. */
export const NO_ANSWER_SCORE: ScoreDTO = {
  accuracy: 0,
  total: 0,
  exactAccuracy: 0,
  scoringVersion: SCORING_VERSION,
};

/** Scores one guess against a specific ruler. Accuracy halves every `halfLife` fraction of the ruler's width. */
export function scoreGuess(ruler: RulerBounds, truth: number, guess: number, params: ScoringParams): FreshScoreDTO {
  const pTruth = toPosition(truth, ruler);
  const distance = Math.abs(toPosition(guess, ruler) - pTruth);
  const exact = exactAccuracy(distance, params);
  const accuracy = Math.round(exact);
  return {
    accuracy,
    total: accuracy,
    distance,
    exactAccuracy: exact,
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
