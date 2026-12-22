/**
 * The V9 bird's frames: what each sprite is, how big to draw it, and where its body meets the world.
 *
 * The numbers come from `bird9.calibration.json`, which `scripts/art/build-bird-v9.py` seeds by
 * measuring the art and a human then corrects in the motion lab. Nothing here measures anything; it
 * only gives the rest of the code a typed, convenient view of that file.
 */

import calibration from '../bird9.calibration.json';

/** Which way the bird is looking, as a world yaw: 0 toward the player, 90 right, 180 away, 270 left. */
export type Yaw = 0 | 45 | 90 | 135 | 180 | 225 | 270 | 315;
export const YAWS: Yaw[] = [0, 45, 90, 135, 180, 225, 270, 315];

/** One beat of the wing. The order here is the order they play. */
export type Phase = 'up' | 'level_down' | 'down' | 'level_up';
export const PHASES: Phase[] = ['up', 'level_down', 'down', 'level_up'];

/** Which side the bird leaves toward and comes back from. */
export type Side = 'left' | 'right';

/** A point inside a sprite, as a fraction of its width and height. */
export type Anchor = readonly [number, number];

export interface Frame {
  /** The key the rest of the code names this frame by, e.g. `perch/right`. */
  key: string;
  /** The shipped WebP, relative to the bird9 art folder. */
  file: string;
  /** The master PNG this came from, so the lab can say what it is showing. */
  src: string;
  /** The sprite's own pixels. */
  px: readonly [number, number];
  /**
   * How big to draw it, in units of the reference master's pixels. Divide by `WORLD_PER_UNIT` to
   * get stage units. Keeping one shared unit here is what stops a frame changing size when the
   * sprite behind it happens to be a different resolution.
   */
  world: readonly [number, number];
  /** The point this pose is registered on: the toes when it is standing, the chest when it is not. */
  anchor: Anchor;
  anchorKind: string;
  /** Where the toes touch down. Null only where no foot shows. */
  footAnchor: Anchor | null;
  /**
   * The point an airborne pose is carried by: the head where an eye is visible, the centre of the
   * body otherwise. The head is used in preference because the body's centroid wanders as the
   * wings open and close, which shifts the bird between two beats of one loop.
   */
  torsoAnchor: Anchor | null;
  /** Which of the two `torsoAnchor` is, so the lab can flag the frames with no face to go on. */
  torsoFrom: 'head' | 'body-centroid';
  /** The body's centroid, kept for reference whichever anchor is in use. */
  bodyCentroid: Anchor | null;
  scale: number;
  /** Which landmark set the scale, so the lab can show what to double-check. */
  scaleFrom: string;
  /**
   * How big the bird comes out here, against `perch/right`. Around 1 for every frame; a frame that
   * strays is one the seeding could not size confidently, and it is the number to watch for a
   * transition that resizes the bird. `scale` cannot be compared between frames, because the V7
   * masters are a quarter the resolution of the V9 ones.
   */
  bodyScale: number;
  category: string;
}

const RAW = calibration as unknown as {
  version: number;
  scaleRef: string;
  frames: Record<string, Omit<Frame, 'key'>>;
};

export const FRAMES: Record<string, Frame> = Object.fromEntries(
  Object.entries(RAW.frames).map(([key, f]) => [key, { ...f, key }]),
);

/**
 * Stage units to one unit of `world`. The reference perched bird measures 741 across, and the bird
 * the game has always drawn is 40 stage units wide, so this holds the new bird at the old one's
 * size. It is the one number to turn if the bird should be bigger or smaller.
 */
export const WORLD_PER_UNIT = 741 / 40;

/** How wide and tall to draw `f`, in stage units. */
export function sizeOf(f: Frame): readonly [number, number] {
  return [f.world[0] / WORLD_PER_UNIT, f.world[1] / WORLD_PER_UNIT];
}

export function frameOf(key: string): Frame {
  const f = FRAMES[key];
  if (!f) throw new Error(`No bird frame ${key}`);
  return f;
}

export function hasFrame(key: string): boolean {
  return key in FRAMES;
}

/** The flight loop frame for one heading and one beat of the wing. */
export function flightKey(yaw: Yaw, phase: Phase): string {
  return `flight/${String(yaw).padStart(3, '0')}/${phase}`;
}

/** The side the bird faces while perched, as a frame key. */
export function perchKey(side: Side): string {
  return `perch/${side}`;
}

/**
 * The yaw a bird flying toward `side` holds. Leaving to the right means facing right.
 */
export function cruiseYaw(side: Side): Yaw {
  return side === 'right' ? 90 : 270;
}

/**
 * The yaws a turn passes through, going the long way round the front of the bird or the back of it.
 *
 * Both routes are listed in the drop's manifest, and both are real art: the front route shows the
 * bird's face at the midpoint, the rear route its back. Picking one or the other is what stops a
 * reversal reading as a sideways slide.
 */
export function turnRoute(from: Side, to: Side, via: 'front' | 'rear'): Yaw[] {
  const right = [90, 45, 0, 315, 270] as Yaw[];
  const rear = [90, 135, 180, 225, 270] as Yaw[];
  const route = via === 'front' ? right : rear;
  return from === 'right' && to === 'left' ? route : [...route].reverse();
}

/** Every frame the game may need, grouped so they can be fetched when they are nearly due. */
export const GROUPS = {
  /** The bird sitting there: what the first paint needs, and nothing more. */
  perch: (side: Side) => [perchKey(side)],
  /** Its small signs of life. */
  idle: (side: Side) => [
    `look/${side}_blink`,
    `look/${side}_chirp`,
    `look/${side}_body_front_head`,
    `look/${side}_body_${side === 'right' ? 'left' : 'right'}_head`,
  ],
  /**
   * The other perched views, which only a shuffle round the rim uses.
   *
   * These have to be warmed or the shuffle can never play: a plan whose sprites have not arrived
   * is skipped, silently and for ever. That is exactly how the whole turn sat unseen before.
   */
  shuffle: () =>
    ['right', 'left', 'front', 'rear', 'front_left', 'front_right', 'rear_left', 'rear_right'].map((n) => `perch/${n}`),
  takeoff: (side: Side) =>
    ['01_crouch', '02_open', '03_push', '04_lift', '05_climb'].map((n) => `takeoff/${side}/${n}`),
  landing: (side: Side) =>
    ['01_approach', '02_brake', '03_reach', '04_contact', '05_settle'].map((n) => `landing/${side}/${n}`),
  /** One heading's four beats. */
  flight: (yaw: Yaw) => PHASES.map((p) => flightKey(yaw, p)),
  /** Every heading a turn passes through. */
  turn: (from: Side, to: Side, via: 'front' | 'rear') =>
    turnRoute(from, to, via).flatMap((y) => PHASES.map((p) => flightKey(y, p))),
} as const;

export const CALIBRATION_VERSION = RAW.version;
export const SCALE_REF = RAW.scaleRef;
