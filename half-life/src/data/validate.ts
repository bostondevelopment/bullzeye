import type { Question } from '../types';

/** Returns a list of problems; empty means the bank is valid. */
export function validateBank(bank: Question[]): string[] {
  const errs: string[] = [];
  const seen = new Set<string>();
  for (const q of bank) {
    const at = `[${q.id}]`;
    if (seen.has(q.id)) errs.push(`${at} duplicate id`);
    seen.add(q.id);
    if (!q.fact || !q.fact.trim()) errs.push(`${at} empty fact`);
    if (!(q.e0 < q.e1)) errs.push(`${at} e0 must be below e1`);
    if (q.e1 - q.e0 > 6) errs.push(`${at} ruler spans more than 6 decades`);
    if (q.truth < Math.pow(10, q.e0) || q.truth > Math.pow(10, q.e1)) errs.push(`${at} truth outside ruler`);
    const pos = (Math.log10(q.truth) - q.e0) / (q.e1 - q.e0);
    if (pos < 0.15 || pos > 0.85) errs.push(`${at} truth at ${(pos * 100).toFixed(0)}% of ruler, want 15-85%`);
    if (q.hard < 0 || q.hard > 1) errs.push(`${at} hard out of 0..1`);
  }
  return errs;
}
