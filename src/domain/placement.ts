import { rngFor } from './rng';

/**
 * Where a guess lands on the target, and what that is called. The arrow, Bully's reaction, the wording and the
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
/**
 * Bully's reaction caption and `OFF_BY` below are shown together (one over the scene, one on the
 * target/results) and must read as the same verdict at a glance, so each ring's pair shares a word
 * or a plain degree of alarm -- never a mild caption next to a harsh offBy, or the reverse.
 */
const CAPTIONS: Record<Ring, string> = {
  gold: 'So close!',
  red: 'Nice shot',
  blue: 'On the board',
  navy: 'Way wide',
  white: 'Wildly wide',
  off: 'Whoops…',
};

/**
 * How far off, in arrow-shooting words -- never numbers or ratios, so the same words fit any
 * question's scale. Keyed by ring (closeness) and by which way the guess flew.
 */
const OFF_BY: Record<Ring, { high: string; low: string }> = {
  gold: { high: 'Nearly spot on', low: 'Nearly spot on' },
  red: { high: 'A touch too high', low: 'A touch too low' },
  blue: { high: 'A bit too high', low: 'A bit too low' },
  navy: { high: 'Way too high', low: 'Way too low' },
  white: { high: 'Wildly too high', low: 'Wildly too low' },
  off: { high: 'Yikes, way too high', low: 'Yikes, way too low' },
};

/** The fun, ruler-free version of "how far off": same words for the same accuracy, on any question. */
export function offByText(accuracy: number, high: boolean): string {
  if (isPerfect(accuracy)) return 'Dead center';
  const ring = ringFor(accuracy);
  return OFF_BY[ring][high ? 'high' : 'low'];
}

export interface ShotInput {
  key: string;
  /** As submitted, in the submitted units, so switching units never moves the arrow. `null`: no answer in time. */
  guess: number | null;
  truth: number;
  accuracy: number;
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
  /** Short label beside the arrow, also shown on the reveal and results screens. */
  offBy: string;
  /** The time ran out with no answer: the arrow goes up out of sight and comes back down beside Bully. */
  noAnswer: boolean;
}

/** The biggest miss there is: as far off the target as an arrow is ever drawn. */
function noAnswerShot(key: string): Shot {
  // Spread a little by question, so several on the results target can still be told apart.
  const drift = (rngFor(`aim|${key}|none`)() - 0.5) * 1.8;
  return {
    accuracy: 0,
    ring: 'off',
    perfect: false,
    reaction: 'miss',
    caption: 'Time\u2019s up!',
    x: OFF_FAR * Math.sin(drift),
    y: -OFF_FAR * Math.cos(drift),
    high: true,
    offBy: 'No answer',
    noAnswer: true,
  };
}

export function shotFor(p: ShotInput): Shot {
  if (p.guess === null) return noAnswerShot(p.key);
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
    offBy: offByText(p.accuracy, high),
    noAnswer: false,
  };
}

/** The shot in words, for screen readers. */
export function describeShot(s: Shot): string {
  if (s.noAnswer) return 'Time ran out with no answer. The arrow flew up out of sight and landed beside Bully.';
  const side = s.high ? 'above' : 'below';
  const miss = s.high ? 'flying over it' : 'dropping below it';
  return s.perfect
    ? 'Bullseye. Your arrow hit the exact centre.'
    : s.ring === 'off'
      ? `Your arrow missed the target, ${miss}.`
      : `Your arrow landed in the ${ringName(s.ring)}, ${side} the bullseye.`;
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
