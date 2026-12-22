import { easeOut } from './math';

/** How the perched bird looks at one moment. Lengths are in stage units, angles in degrees. */
export interface BirdPose {
  /** Which picture of the strip: 0 at rest (with its wing cut out, so it can beat), 1 to 4 a wingbeat. */
  frame: number;
  /** Offset from the perch: up is negative y. */
  x: number;
  y: number;
  /** Pitch about the feet: positive tips the beak down. */
  rot: number;
  /** Squash and stretch about the feet. */
  sx: number;
  sy: number;
  /** The wing's angle about its shoulder: positive lifts it, negative lowers it over the tail. */
  wing: number;
  /** 0 eye open, 1 shut. */
  blink: number;
}

export const BIRD_REST: BirdPose = { frame: 0, x: 0, y: 0, rot: 0, sx: 1, sy: 1, wing: 0, blink: 0 };

/**
 * One round of the bird's life on the target, the same length as Bully's idle loop, so the two stay in step: it blinks,
 * pecks at the rim while he reads, and starts up in a flutter when he lifts the bow. All the while its wing beats
 * slowly, as if it were keeping itself up.
 */
export const BIRD_LOOP = 11000;
/** One slow wingbeat. */
const BEAT = 1700;

/** A quick there-and-back, 0 to 1 to 0, over `ms` from `at`. */
function blip(c: number, at: number, ms: number): number {
  const u = (c - at) / ms;
  return u <= 0 || u >= 1 ? 0 : Math.sin(u * Math.PI);
}

/** The bird perched, at `ms` into its loop. Still with reduced motion. */
export function birdIdle(ms: number, reduced: boolean): BirdPose {
  if (reduced) return BIRD_REST;
  const c = ((ms % BIRD_LOOP) + BIRD_LOOP) % BIRD_LOOP;

  // a slow wingbeat; the body lifts a touch on each downstroke
  const phase = (ms / BEAT) * 2 * Math.PI;
  // mostly below where it was painted: lifting far would open the cut between wing and tail
  const wing = -4 - 6 * Math.sin(phase);
  let y = -0.7 * Math.cos(phase);
  let rot = 0;
  let frame = 0;

  // two pecks at the target's rim
  rot += 22 * easeOut(blip(c, 5200, 230)) + 22 * easeOut(blip(c, 5520, 230));
  y += 1.2 * blip(c, 5200, 230) + 1.2 * blip(c, 5520, 230);

  // starts when Bully lifts the bow: a flurry of wingbeats, rising a little off the perch and settling again
  if (c >= 8650 && c < 9250) {
    frame = 1 + (Math.floor((c - 8650) / 55) % 4);
    y -= 6 * Math.sin(((c - 8650) / 600) * Math.PI);
  }

  // blinks, now and then a double
  const blink = Math.max(
    blip(c, 900, 140),
    blip(c, 3450, 150),
    blip(c, 7300, 140),
    blip(c, 6100, 120),
    blip(c, 6280, 120),
    blip(c, 10900, 120),
  );

  return { frame, x: 0, y, rot, sx: 1, sy: 1, wing: frame === 0 ? wing : 0, blink };
}
