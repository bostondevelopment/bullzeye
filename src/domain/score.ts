import type { ScoreDTO } from '../contracts/api';

export interface ScoringParams {
  halfLifeDecades: number;
  maxAccuracy: number;
  maxBonus: number;
}

/**
 * Scores one guess. Accuracy halves every `halfLifeDecades` of error.
 * Bonus is earned for being closer to the truth than the crowd median.
 */
export function scoreGuess(truth: number, guess: number, crowdMedian: number, params: ScoringParams): ScoreDTO {
  const errorDecades = Math.abs(Math.log10(guess / truth));
  const crowdErrorDecades = Math.abs(Math.log10(crowdMedian / truth));
  const accuracy = Math.round(params.maxAccuracy * 0.5 ** (errorDecades / params.halfLifeDecades));
  const share = crowdErrorDecades > 0 ? Math.max(0, Math.min(1, 1 - errorDecades / crowdErrorDecades)) : 0;
  const bonus = crowdErrorDecades > 0 ? Math.round(params.maxBonus * share) : 0;
  return { accuracy, bonus, total: accuracy + bonus, errorDecades, crowdErrorDecades };
}

/** Ratings are ordered highest first. Returns the first whose minimum the total meets. */
export function ratingFor(total: number, ratings: ReadonlyArray<{ minTotal: number; label: string }>): string {
  return ratings.find((r) => total >= r.minTotal)?.label ?? '';
}

export function squareFor(accuracy: number, squares: ReadonlyArray<{ minAccuracy: number; square: string }>): string {
  return squares.find((s) => accuracy >= s.minAccuracy)?.square ?? '';
}
