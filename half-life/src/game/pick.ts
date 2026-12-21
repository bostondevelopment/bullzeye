import type { Question } from '../types';
import { rngFor } from './rng';

export const N = 5;

/** Fisher-Yates shuffle seeded by "pick|" + seed; take the first N. */
export function pickQuestions(bank: Question[], seed: string, n = N): Question[] {
  const r = rngFor('pick|' + seed);
  const a = bank.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, n);
}
