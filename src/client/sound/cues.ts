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
  | 'hit'
  | 'thump'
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

export interface Voice {
  sound: Sound;
  /** Ms after the cue. */
  at: number;
  gain: number;
  /** Playback speed, and pitch with it. */
  rate: number;
}

const v = (sound: Sound, gain: number, at = 0, rate = 1): Voice => ({ sound, at, gain, rate });

/** How Bully takes it. The better the shot, the more he makes of it; a miss is funny rather than a telling-off. */
const REACTION: Record<Reaction, Voice[]> = {
  // the hit is left alone for a moment before anyone celebrates
  bull: [v('win', 0.8, 200), v('bellow', 1, 460)],
  inner: [v('nice', 0.6, 180), v('snort', 0.9, 380, 1.08)],
  strong: [v('snort', 0.85, 340)],
  outer: [v('grunt', 0.7, 360)],
  edge: [v('groan', 0.65, 320)],
  miss: [v('sigh', 0.9, 420), v('lose', 0.5, 300)],
};

function impact(shot: Shot): Voice[] {
  const reaction = REACTION[shot.reaction];
  if (shot.ring === 'off') {
    // high goes over the top and is only heard passing; low, or never aimed, ends in the dirt
    const over = shot.high && !shot.noAnswer;
    return [over ? v('whoosh', 0.35, 0, 0.75) : v('dirt', 0.9), ...reaction];
  }
  if (shot.perfect) return [v('hit', 1), v('thump', 0.9), ...reaction];
  // duller toward the rim
  const edge = shot.reaction === 'edge';
  return [v('hit', edge ? 0.7 : 0.9, 0, edge ? 0.88 : 1), ...reaction];
}

export function voicesFor(cue: ShotCue, shot: Shot): Voice[] {
  switch (cue) {
    case 'draw':
      return [v('creak', 0.45)];
    case 'release':
      return [v('release', 0.8), v('whoosh', 0.5, 30, shot.noAnswer ? 1.25 : 1)];
    case 'bird':
      return [v('wings', 0.35), v('chirp', 0.25, 60)];
    case 'fall':
      return [v('whoosh', 0.5, 0, 0.8)];
    case 'impact':
      return impact(shot);
    case 'stomp':
      return [v('thump', 0.8)];
  }
}
