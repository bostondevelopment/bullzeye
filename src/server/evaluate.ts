import type { GuessReceipt, GuessRequest, PuzzleRef } from '../contracts/api';
import type { UnitSystem } from '../contracts/banks';
import { ApiError } from '../contracts/errors';
import { simulateCrowd } from '../domain/crowd';
import { scoreGuess } from '../domain/score';
import type { LoadedBank } from './bank';
import { puzzleQuestionIds } from './puzzles';

/**
 * Scores one guess against the answer key and returns the reveal.
 * Only this function reads answers, so the client only learns the truth after it guesses.
 */
export function evaluateGuess(bank: LoadedBank, ref: PuzzleRef, req: GuessRequest): GuessReceipt {
  const { questionId, guess } = req;
  if (!puzzleQuestionIds(bank, ref).includes(questionId)) {
    throw new ApiError(422, 'question_not_in_puzzle', `${questionId} is not part of this puzzle`);
  }
  const question = bank.byId.get(questionId);
  const answer = bank.answers.get(questionId);
  if (!question || !answer) throw new ApiError(404, 'question_not_found', `no question ${questionId}`);

  const system: UnitSystem = guess.system;
  const pres = question.presentations[system];
  if (!pres) throw new ApiError(422, 'system_unavailable', `${questionId} has no ${system} presentation`);

  const { minExp, maxExp } = pres.ruler;
  const lo = 10 ** minExp;
  const hi = 10 ** maxExp;
  const slack = 10 ** bank.scoring.scoring.maxGuessOutsideRulerDecades;
  if (guess.value < lo / slack || guess.value > hi * slack) {
    throw new ApiError(422, 'guess_out_of_range', `guess is far outside the ${fmtRange(lo, hi)} ruler`);
  }
  const inRange = Math.min(hi, Math.max(lo, guess.value));
  const accepted = Number(inRange.toPrecision(6));

  const truth: GuessReceipt['truth'] = { metric: answer.truths.metric.value };
  const fact: GuessReceipt['fact'] = { metric: answer.truths.metric.fact };
  const crowd: GuessReceipt['crowd'] = {
    metric: simulateCrowd(
      { id: question.id, hard: question.hard, truth: answer.truths.metric.value },
      ref.key,
      bank.scoring.crowdModel,
    ),
  };
  if (answer.truths.us) {
    truth.us = answer.truths.us.value;
    fact.us = answer.truths.us.fact;
    crowd.us = simulateCrowd(
      { id: question.id, hard: question.hard, truth: answer.truths.us.value },
      ref.key,
      bank.scoring.crowdModel,
    );
  }
  const truthInSystem = truth[system] ?? answer.truths.metric.value;
  const crowdInSystem = crowd[system] ?? crowd.metric;
  const score = scoreGuess(truthInSystem, accepted, crowdInSystem.median, bank.rules);

  return {
    ref,
    questionId,
    guess: { value: accepted, system, clamped: inRange !== guess.value },
    truth,
    fact,
    crowd,
    score,
  };
}

function fmtRange(lo: number, hi: number): string {
  return `${lo.toLocaleString('en-US')} to ${hi.toLocaleString('en-US')}`;
}
