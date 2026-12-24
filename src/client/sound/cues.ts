import { COUNTDOWN, type CountdownConfig } from '../../domain/countdown';
import type { Reaction, Shot } from '../../domain/placement';
import type { ShotCue } from '../shot/scene';

/**
 * What each moment of a shot sounds like, with no audio in it, so it can be read, tuned and tested on
 * its own. The scene says when; this says what.
 */

/** A sound by name. Where there are several takes of it (`hit-1`, `hit-2`), one is picked each time. */
export type Sound =
  | 'creak'
  | 'release'
  | 'whoosh'
  | 'over'
  | 'fall'
  | 'hit'
  | 'accent'
  | 'stomp'
  | 'dirt'
  | 'wings'
  | 'chirp'
  | 'snort'
  | 'sigh'
  | 'grunt'
  | 'groan'
  | 'bellow'
  | 'win'
  | 'nice'
  | 'lose';

/** The moments of a round outside the shot. */
export type Moment = 'warn' | 'tick' | 'timeup' | 'lock' | 'great' | 'fine' | 'poor';

/**
 * A place in the game that a sound fills. Its own name, unless two places share a recording: then each
 * has a name, so that the sound lab can change one without moving the other.
 */
export type Slot = Sound | Moment;

export interface Voice {
  sound: Sound | Moment;
  slot: Slot;
  /** Ms after the cue. */
  at: number;
  gain: number;
  /** Playback speed, and pitch with it. */
  rate: number;
}

const v = (sound: Sound | Moment, gain: number, at = 0, rate = 1, slot: Slot = sound): Voice => ({
  sound,
  slot,
  at,
  gain,
  rate,
});

/** How Bully takes it. The better the shot, the more he makes of it; a miss is funny rather than a telling-off. */
const REACTION: Record<Reaction, Voice[]> = {
  // the hit is left alone for a moment before anyone celebrates
  bull: [v('win', 0.8, 200), v('bellow', 0.85, 460)],
  inner: [v('nice', 0.6, 180), v('snort', 0.85, 380)],
  strong: [v('snort', 0.85, 340)],
  outer: [v('grunt', 0.7, 360)],
  edge: [v('groan', 0.65, 320)],
  miss: [v('sigh', 0.75, 420), v('lose', 0.5, 300)],
};

function impact(shot: Shot): Voice[] {
  const reaction = REACTION[shot.reaction];
  if (shot.ring === 'off') {
    // high goes over the top and is only heard passing; low, or never aimed, ends in the dirt
    const over = shot.high && !shot.noAnswer;
    return [over ? v('over', 0.35) : v('dirt', 0.9), ...reaction];
  }
  if (shot.perfect) return [v('hit', 1), v('accent', 0.75), ...reaction];
  // duller toward the rim
  const edge = shot.reaction === 'edge';
  return [v('hit', edge ? 0.7 : 0.9, 0, edge ? 0.88 : 1), ...reaction];
}

export function voicesFor(cue: ShotCue, shot: Shot): Voice[] {
  switch (cue) {
    case 'draw':
      return [v('creak', 0.45)];
    case 'release':
      return [v('release', 0.8), v('whoosh', 0.5, 30)];
    case 'bird':
      return [v('wings', 0.35), v('chirp', 0.25, 60)];
    case 'fall':
      return [v('fall', 0.5)];
    case 'impact':
      return impact(shot);
    case 'stomp':
      return [v('stomp', 0.8)];
  }
}

export const MOMENTS: Record<Moment, Voice> = {
  warn: v('warn', 0.3),
  tick: v('tick', 0.32),
  timeup: v('timeup', 0.6),
  lock: v('lock', 0.5),
  // a beat after the results appear, so it is not on top of the tap that opened them
  great: v('great', 0.6, 150),
  fine: v('fine', 0.55, 150),
  // the same tune as a miss, a little softer
  poor: v('lose', 0.45, 150, 1, 'poor'),
};

/**
 * What the clock sounds like as it goes from one whole second to the next. Only a step of exactly one
 * counts, so a resumed question or a tab coming back never plays the seconds that were missed.
 */
export function clockMoment(was: number, now: number, config: CountdownConfig = COUNTDOWN): Moment | null {
  if (was - now !== 1) return null;
  if (now === config.warningSeconds) return 'warn';
  return now >= 1 && now <= config.urgentSeconds ? 'tick' : null;
}

/** The closing tune: the top two ratings are great, the bottom one is poor, and the rest are fine. */
export function roundMoment(total: number, ratings: ReadonlyArray<{ minTotal: number }>): Moment {
  const i = ratings.findIndex((r) => total >= r.minTotal);
  if (i >= 0 && i < 2) return 'great';
  return i < 0 || i === ratings.length - 1 ? 'poor' : 'fine';
}
