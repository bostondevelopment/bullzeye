import type { GuessReceipt, GuessRequest, PuzzleRef } from '../contracts/api';
import type { UnitSystem } from '../contracts/banks';
import { ApiError } from '../contracts/errors';
import { simulateCrowd } from '../domain/crowd';
import { scoreGuess } from '../domain/score';
import type { LoadedBank } from './bank';
import { placedRuler, puzzleQuestionIds } from './puzzles';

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
  if (!question.presentations[system]) {
    throw new ApiError(422, 'system_unavailable', `${questionId} has no ${system} presentation`);
  }

  // A guess past the ruler's end is scored as typed, not moved onto the ruler. The ruler is placed so the
  // answer is well inside it, so the ends cannot be used to score a near-miss as a hit.
  const ruler = placedRuler(bank, ref, questionId, system);
  const { min: lo, max: hi } = ruler;
  const slackDecades = bank.scoring.scoring.maxGuessOutsideRulerDecades;
  // Log: slack is a number of decades past either end. Linear: the same number of ruler-widths, since there
  // are no decades to count. Neither shipped presentation is linear yet; this keeps the check total either way.
  const [farLo, farHi] =
    ruler.scale === 'log'
      ? [lo / 10 ** slackDecades, hi * 10 ** slackDecades]
      : [lo - slackDecades * (hi - lo), hi + slackDecades * (hi - lo)];
  if (guess.value < farLo || guess.value > farHi) {
    throw new ApiError(422, 'guess_out_of_range', `guess is far outside the ${fmtRange(lo, hi)} ruler`);
  }
  const outsideRuler = guess.value < lo || guess.value > hi;
  const accepted = Number(guess.value.toPrecision(6));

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
  const score = scoreGuess(ruler, truthInSystem, accepted, crowdInSystem.median, bank.rules);

  return {
    ref,
    questionId,
    guess: { value: accepted, system, outsideRuler },
    truth,
    fact,
    crowd,
    score,
  };
}

function fmtRange(lo: number, hi: number): string {
  return `${lo.toLocaleString('en-US')} to ${hi.toLocaleString('en-US')}`;
}
