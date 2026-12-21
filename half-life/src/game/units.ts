import type { CrowdResult, Question, Result, Sys, Variant } from '../types';

/** Attaches US variants (keyed by question id) to the metric bank. Unknown ids are ignored. */
export function attachUs(bank: Question[], variants: Record<string, Variant>): Question[] {
  return bank.map(q => (variants[q.id] ? { ...q, us: variants[q.id] } : q));
}

/** The question as shown in a system. Questions without a US variant look the same in both. */
export function viewOf(q: Question, sys: Sys): Question {
  if (sys === 'metric' || !q.us) return q;
  const u = q.us;
  return { ...q, prompt: u.prompt, unit: u.unit, truth: u.truth, e0: u.e0, e1: u.e1, fact: u.fact ?? q.fact };
}

/**
 * Converts a value between systems using the question's own ratio (US truth / metric truth),
 * so a guess and its truth convert by the same factor and the score does not change.
 */
export function convertValue(v: number, q: Question, from: Sys, to: Sys): number {
  if (from === to || !q.us) return v;
  const f = q.us.truth / q.truth;
  return to === 'us' ? v * f : v / f;
}

/** Re-expresses a scored result in another system. The score and bonus are kept as they were. */
export function withSystem(r: Result, to: Sys, crowd: CrowdResult): Result {
  if (r.sys === to) return r;
  return { ...r, sys: to, q: viewOf(r.base, to), guess: convertValue(r.guess, r.base, r.sys, to), crowd };
}
