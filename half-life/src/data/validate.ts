import type { Question } from '../types';
import { viewOf } from '../game/units';

/** Returns a list of problems; empty means the bank is valid. Every ruler is checked in each system it appears in. */
export function validateBank(bank: Question[]): string[] {
  const errs: string[] = [];
  const seen = new Set<string>();
  for (const q of bank) {
    const at = `[${q.id}]`;
    if (seen.has(q.id)) errs.push(`${at} duplicate id`);
    seen.add(q.id);
    if (q.hard < 0 || q.hard > 1) errs.push(`${at} hard out of 0..1`);
    if (!q.fact || !q.fact.trim()) errs.push(`${at} empty fact`);

    for (const sys of ['metric', 'us'] as const) {
      if (sys === 'us' && !q.us) continue;
      const v = viewOf(q, sys), tag = sys === 'us' ? `${at}/us` : at;
      if (!v.prompt || !v.prompt.trim()) errs.push(`${tag} empty prompt`);
      if (!v.fact || !v.fact.trim()) errs.push(`${tag} empty fact`);
      if (!(v.e0 < v.e1)) errs.push(`${tag} e0 must be below e1`);
      if (v.e1 - v.e0 > 6) errs.push(`${tag} ruler spans more than 6 decades`);
      if (v.truth < Math.pow(10, v.e0) || v.truth > Math.pow(10, v.e1)) errs.push(`${tag} truth outside ruler`);
      const pos = (Math.log10(v.truth) - v.e0) / (v.e1 - v.e0);
      if (pos < 0.15 || pos > 0.85) errs.push(`${tag} truth at ${(pos * 100).toFixed(0)}% of ruler, want 15-85%`);
    }
  }
  return errs;
}
