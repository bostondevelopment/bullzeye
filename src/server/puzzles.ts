import type { PuzzleDTO, PuzzleRef, QuestionDTO } from '../contracts/api';
import { puzzleNo } from '../domain/dates';
import { pickIds } from '../domain/pick';
import type { LoadedBank } from './bank';

/** The question ids a puzzle contains. Deterministic from its reference, so no server state is needed. */
export function puzzleQuestionIds(bank: LoadedBank, ref: PuzzleRef): string[] {
  return pickIds(
    bank.questions.map((q) => q.id),
    ref.key,
    bank.scoring.questionsPerPuzzle,
  );
}

/** Builds the playable puzzle. Contains no answers. */
export function buildPuzzle(bank: LoadedBank, ref: PuzzleRef): PuzzleDTO {
  const questions: QuestionDTO[] = puzzleQuestionIds(bank, ref).map((id) => {
    const q = bank.byId.get(id);
    if (!q) throw new Error(`question ${id} missing`);
    return { id: q.id, short: q.short, presentations: q.presentations };
  });
  return {
    ref,
    number: ref.mode === 'daily' ? puzzleNo(ref.key) : null,
    questions,
  };
}
