import type { GuessReceipt, QuestionDTO, ScoreDTO } from '../../contracts/api';
import type { UnitSystem } from '../../contracts/banks';
import { type Shot, shotFor } from '../../domain/placement';
import { legacyExactAccuracy } from '../../domain/score';
import { convertBetween } from '../../domain/units';
import { effectiveSystem } from './reducer';

/** A stored receipt, expressed in the units on screen. The score is unchanged by the conversion. */
export interface RevealView {
  system: UnitSystem;
  guess: number;
  truth: number;
  fact: string;
  crowd: { median: number; lo: number; hi: number };
  score: ScoreDTO;
  beatCrowd: boolean;
}

export function revealViewOf(receipt: GuessReceipt, question: QuestionDTO, shown: UnitSystem): RevealView {
  const system = effectiveSystem(question, shown);
  const factor = question.presentations.us?.fromMetric ?? 1;
  return {
    system,
    guess: convertBetween(receipt.guess.value, receipt.guess.system, system, factor),
    truth: receipt.truth[system] ?? receipt.truth.metric,
    fact: receipt.fact[system] ?? receipt.fact.metric,
    crowd: receipt.crowd[system] ?? receipt.crowd.metric,
    score: receipt.score,
    beatCrowd: receipt.score.bonus > 0,
  };
}

/**
 * Where a stored guess lands. Uses the units it was submitted in, so switching units never moves an arrow.
 * Always uses the unrounded accuracy stored on the receipt itself (or, for a receipt from before
 * `normalized-v2`, the frozen legacy formula) — never the live scoring rules, which may have since changed.
 */
export function shotOf(receipt: GuessReceipt): Shot {
  const { score, guess, truth } = receipt;
  const accuracy = score.exactAccuracy ?? legacyExactAccuracy(score.errorDecades ?? 0);
  const crowdAccuracy = score.exactCrowdAccuracy ?? legacyExactAccuracy(score.crowdErrorDecades ?? 0);
  return shotFor({
    key: receipt.questionId,
    guess: guess.value,
    truth: truth[guess.system] ?? truth.metric,
    accuracy,
    crowdAccuracy,
    bonus: score.bonus,
  });
}
