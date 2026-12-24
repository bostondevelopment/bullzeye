import type { PresentationDTO, PuzzleDTO, PuzzleRef, QuestionDTO, RulerDTO } from '../contracts/api';
import type { UnitSystem } from '../contracts/banks';
import { dailyIds, practiceIds } from '../domain/calendar';
import { puzzleNo } from '../domain/dates';
import { placeRuler } from '../domain/ruler';
import type { LoadedBank } from './bank';

/**
 * The ruler a presentation is drawn on for this puzzle, in real units.
 * Log presentations are placed around the answer each puzzle, so this needs the answer key.
 * Linear presentations use their authored, fixed bounds directly: there is no magnitude to hide.
 */
export function placedRuler(bank: LoadedBank, ref: PuzzleRef, questionId: string, system: UnitSystem): RulerDTO {
  const pres = bank.byId.get(questionId)?.presentations[system];
  const truth = bank.answers.get(questionId)?.truths[system];
  if (!pres || !truth) throw new Error(`${questionId}/${system} has no presentation or truth`);

  if (pres.scale === 'linear') {
    if (pres.min === undefined || pres.max === undefined)
      throw new Error(`${questionId}/${system} linear ruler needs min and max`);
    return { scale: 'linear', min: pres.min, max: pres.max };
  }
  if (pres.span === undefined) throw new Error(`${questionId}/${system} log ruler needs a span`);
  const { truthMinFraction, truthMaxFraction } = bank.scoring.scoring;
  const { minExp, maxExp } = placeRuler(truth.value, pres.span, `${ref.mode}|${ref.key}|${questionId}|${system}`, {
    minFraction: truthMinFraction,
    maxFraction: truthMaxFraction,
  });
  return { scale: 'log', min: 10 ** minExp, max: 10 ** maxExp };
}

/** The question ids a puzzle contains. Deterministic from its reference, so no server state is needed. */
export function puzzleQuestionIds(bank: LoadedBank, ref: PuzzleRef): string[] {
  const pick = ref.mode === 'daily' ? dailyIds : practiceIds;
  return pick(bank.calendar, bank.questions, ref.key, bank.scoring.questionsPerPuzzle);
}

/** Builds the playable puzzle. Contains rulers but no answers. */
export function buildPuzzle(bank: LoadedBank, ref: PuzzleRef): PuzzleDTO {
  const questions: QuestionDTO[] = puzzleQuestionIds(bank, ref).map((id) => {
    const q = bank.byId.get(id);
    if (!q) throw new Error(`question ${id} missing`);
    const present = (system: UnitSystem): PresentationDTO => {
      const pres = q.presentations[system];
      if (!pres) throw new Error(`${id} has no ${system} presentation`);
      const { scale: _scale, span: _span, min: _min, max: _max, ...rest } = pres;
      return { ...rest, ruler: placedRuler(bank, ref, id, system) };
    };
    const presentations = q.presentations.us
      ? { metric: present('metric'), us: present('us') }
      : { metric: present('metric') };
    return { id: q.id, short: q.short, presentations };
  });
  return {
    ref,
    number: ref.mode === 'daily' ? puzzleNo(ref.key) : null,
    questions,
  };
}
