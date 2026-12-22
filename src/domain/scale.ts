/**
 * The one place that knows how a ruler maps real values to a 0..1 position and back. Rendering,
 * dragging, keyboard input, scoring and the crowd all read a ruler through this, so they can never disagree.
 */
export type Scale = 'linear' | 'log';

export interface RulerBounds {
  scale: Scale;
  min: number;
  max: number;
}

/** Throws with every problem, so an author gets the full picture at once. */
export function validateRuler(r: RulerBounds): void {
  const errs: string[] = [];
  if (!Number.isFinite(r.min) || !Number.isFinite(r.max)) errs.push('min and max must be finite');
  else {
    if (r.min >= r.max) errs.push('min must be less than max');
    if (r.scale === 'log' && r.min <= 0) errs.push('a log ruler needs a positive min');
  }
  if (errs.length > 0) throw new Error(`invalid ruler: ${errs.join('; ')}`);
}

/** Value to position, 0 at `min` and 1 at `max`. Not clamped: a value past either end gives a position outside 0..1. */
export function toPosition(value: number, r: RulerBounds): number {
  if (r.scale === 'log') return (Math.log(value) - Math.log(r.min)) / (Math.log(r.max) - Math.log(r.min));
  return (value - r.min) / (r.max - r.min);
}

/** Position to value. Inverse of `toPosition`. */
export function fromPosition(p: number, r: RulerBounds): number {
  if (r.scale === 'log') return Math.exp(Math.log(r.min) + p * (Math.log(r.max) - Math.log(r.min)));
  return r.min + p * (r.max - r.min);
}
