import { verdict } from './format';
import { rngFor } from './rng';

/**
 * Where a guess lands on the target, and what that is called. The arrow, the crowd ring, Bully's reaction, the wording and the
 * results board all come from here, so they cannot disagree. Display only: nothing here changes a score.
 * Accuracy is always the unrounded value (see `exactAccuracy` in score.ts). Radii are fractions of the painted face.
 */
export type Ring = 'gold' | 'red' | 'blue' | 'navy' | 'white' | 'off';

interface Band {
  ring: Ring;
  /** Lowest accuracy in the ring, inclusive. */
  min: number;
  inner: number;
  outer: number;
  name: string;
}

/** Highest first. `outer` is the painted edge of the ring. Red and gold share the green share square; the rest match one each. */
export const BANDS: readonly Band[] = [
  { ring: 'gold', min: 90, inner: 0, outer: 0.22, name: 'gold ring' },
  { ring: 'red', min: 80, inner: 0.22, outer: 0.4, name: 'red ring' },
  { ring: 'blue', min: 50, inner: 0.4, outer: 0.58, name: 'light blue ring' },
  { ring: 'navy', min: 20, inner: 0.58, outer: 0.79, name: 'navy ring' },
  { ring: 'white', min: 10, inner: 0.79, outer: 1, name: 'white ring' },
];
/** The wooden rim, outside the last ring. */
export const RIM = 98 / 84;
/** Arrows that miss pass clear of the rim, between these radii. */
const OFF_NEAR = 1.3;
export const OFF_FAR = 1.42;
/** Keeps an arrow off the painted lines, so the ring it is in is never in doubt. */
const INSET = 0.022;

/** An answer that shows as 100 is a perfect one: exact centre, biggest celebration. */
export const isPerfect = (accuracy: number) => accuracy >= 99.5;

const bandAt = (accuracy: number) => BANDS.find((b) => accuracy >= b.min);

export const ringFor = (accuracy: number): Ring => bandAt(accuracy)?.ring ?? 'off';

export const ringName = (ring: Ring): string => BANDS.find((b) => b.ring === ring)?.name ?? 'off the target';

/** Distance from the bullseye. Falls strictly as accuracy rises, so the closer guess is always the closer arrow. */
export function radiusFor(accuracy: number): number {
  if (isPerfect(accuracy)) return 0;
  const i = BANDS.findIndex((b) => accuracy >= b.min);
  const b = BANDS[i];
  if (!b) return OFF_FAR - ((OFF_FAR - OFF_NEAR) * Math.max(0, accuracy)) / 10;
  const top = BANDS[i - 1]?.min ?? 100;
  const from = b.inner === 0 ? 0 : b.inner + INSET;
  const to = b.outer - INSET;
  return from + ((to - from) * (top - accuracy)) / (top - b.min);
}

/** Bully's reactions, best first. */
export type Reaction = 'bull' | 'inner' | 'strong' | 'outer' | 'edge' | 'miss';

const REACTIONS: Record<Ring, Reaction> = {
  gold: 'inner',
  red: 'strong',
  blue: 'outer',
  navy: 'edge',
  white: 'edge',
  off: 'miss',
};
const CAPTIONS: Record<Ring, string> = {
  gold: 'So close!',
  red: 'Nice shot',
  blue: 'On the board',
  navy: 'A bit wide',
  white: 'Barely!',
  off: 'Whoops…',
};

export type CrowdResult = 'beat' | 'level' | 'behind';

export interface ShotInput {
  key: string;
  /** As submitted, in the submitted units, so switching units never moves the arrow. */
  guess: number;
  truth: number;
  accuracy: number;
  crowdAccuracy: number;
  bonus: number;
}

export interface Shot {
  accuracy: number;
  ring: Ring;
  perfect: boolean;
  reaction: Reaction;
  caption: string;
  /** Landing point in face radii from the bullseye. y grows downward: a guess that is too high lands above. */
  x: number;
  y: number;
  high: boolean;
  /** Short label beside the arrow, the same words as the verdict. */
  offBy: string;
  /** Radius of the crowd ring, or null when the crowd median is off the target. */
  crowdRadius: number | null;
  crowd: CrowdResult;
}

export function shotFor(p: ShotInput): Shot {
  const ring = ringFor(p.accuracy);
  const perfect = isPerfect(p.accuracy);
  const r = radiusFor(p.accuracy);
  const high = p.guess >= p.truth;
  // Sideways drift is seeded by the guess, so the arrow is in the same place on every visit.
  const drift = (rngFor(`aim|${p.key}|${p.guess}`)() - 0.5) * 1.8;
  return {
    accuracy: p.accuracy,
    ring,
    perfect,
    reaction: perfect ? 'bull' : REACTIONS[ring],
    caption: perfect ? 'Bullseye!' : CAPTIONS[ring],
    x: r * Math.sin(drift),
    y: (high ? -1 : 1) * r * Math.cos(drift),
    high,
    offBy: verdict(p.guess, p.truth).replace(/\.$/, ''),
    crowdRadius: ringFor(p.crowdAccuracy) === 'off' ? null : radiusFor(p.crowdAccuracy),
    crowd: p.bonus > 0 ? 'beat' : p.accuracy >= p.crowdAccuracy ? 'level' : 'behind',
  };
}

/** The shot in words, for screen readers. */
export function describeShot(s: Shot): string {
  const side = s.high ? 'above' : 'below';
  const miss = s.high ? 'flying over it' : 'dropping below it';
  const arrow = s.perfect
    ? 'Bullseye. Your arrow hit the exact centre.'
    : s.ring === 'off'
      ? `Your arrow missed the target, ${miss}.`
      : `Your arrow landed in the ${ringName(s.ring)}, ${side} the bullseye.`;
  const crowd =
    s.crowdRadius === null
      ? 'The crowd median missed the target.'
      : s.crowd === 'beat'
        ? 'You landed inside the crowd ring.'
        : s.crowd === 'level'
          ? 'You are level with the crowd ring.'
          : 'You landed outside the crowd ring.';
  return `${arrow} ${crowd}`;
}

/** How the guess compares with the crowd, for the result line. */
export function crowdLine(s: Shot): string {
  if (s.crowd === 'beat') return 'You beat the crowd median.';
  if (s.crowd === 'level') return s.perfect ? 'The crowd nailed it too.' : 'You and the crowd median were level.';
  return s.crowdRadius === 0 ? 'The crowd nailed it.' : 'The crowd median was closer.';
}

/**
 * Scores are whole numbers but rings use the unrounded accuracy, so 79.6 scores 80 and lands in light blue. Those few cases get a
 * line that says so. Null when the rounded number and the ring agree.
 */
export function roundingNote(accuracy: number): string | null {
  const shown = Math.round(accuracy);
  if (ringFor(shown) === ringFor(accuracy)) return null;
  const where = ringFor(accuracy) === 'off' ? 'off the target' : `in the ${ringName(ringFor(accuracy))}`;
  return `Accuracy was ${(Math.floor(accuracy * 10) / 10).toFixed(1)}, rounded up to ${shown}, so the arrow is ${where}.`;
}
