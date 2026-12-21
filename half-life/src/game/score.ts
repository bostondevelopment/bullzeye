import type { Question } from '../types';

export const HALF = 0.2; // decades of error that halve the score (10^0.2 = 1.585)
export const MAX_TOTAL = 5 * 150;

export function score(truth: number, guess: number, crowdMed: number) {
  const e = Math.abs(Math.log10(guess / truth));
  const ce = Math.abs(Math.log10(crowdMed / truth));
  const acc = Math.round(100 * Math.pow(0.5, e / HALF));
  const bonus = ce > 0 ? Math.round(50 * Math.max(0, Math.min(1, 1 - e / ce))) : 0;
  return { e, ce, acc, bonus, total: acc + bonus };
}

export function ratingFor(t: number): string {
  if (t >= 650) return 'Isotope grade';
  if (t >= 500) return 'Sharp';
  if (t >= 350) return 'Steady';
  if (t >= 200) return 'Warming up';
  return 'Decayed';
}

export const posOf = (q: Question, v: number) =>
  Math.max(0, Math.min(1, (Math.log10(v) - q.e0) / (q.e1 - q.e0)));
