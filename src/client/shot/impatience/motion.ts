/**
 * What each impatient gesture does to a pose, as plain functions of how far into the gesture we are.
 *
 * Nothing here draws or schedules; it takes the idle pose the game would have drawn anyway and hands
 * back a changed copy. That keeps every gesture reversible by simply not calling it, which is what
 * makes cancelling one free.
 */

import { clamp, D2R, easeInOut, lerp, type Point } from '../math';
import type { HeadView, Pose } from '../rig';
import { RIG } from '../rigData';

/** Shoulder to wrist, the length the shoulder-roll percentages are measured against. */
const ARM = RIG.bones.upper + RIG.bones.fore;

/** One keyframe of the shoulder roll. Percentages are of `ARM`; negative lifts the shoulder. */
interface ShoulderKey {
  t: number;
  near: number;
  arm: number;
  far: number;
  bow: number;
}

/**
 * Two small cycles and a neutral return, a shoulder being loosened rather than a shrug. The numbers
 * are the art kit's suggested curve; they are relative, and they go through the live rig's own IK,
 * so the arm still bends the way it always does and the bow hand never leaves the riser.
 */
const SHOULDER: ShoulderKey[] = [
  { t: 0, near: 0, arm: 0, far: 0, bow: 0 },
  { t: 140, near: -4, arm: 7, far: -2, bow: 1 },
  { t: 310, near: 1, arm: -3, far: 0, bow: 0 },
  { t: 470, near: -3, arm: 5, far: -1.5, bow: -1 },
  { t: 620, near: 1, arm: -2, far: 0, bow: 0 },
  { t: 800, near: 0, arm: 0, far: 0, bow: 0 },
];

export const SHOULDER_MS = 800;

function sampleShoulder(t: number): ShoulderKey {
  const last = SHOULDER[SHOULDER.length - 1] as ShoulderKey;
  if (t <= 0) return SHOULDER[0] as ShoulderKey;
  if (t >= last.t) return last;
  for (let i = 1; i < SHOULDER.length; i++) {
    const b = SHOULDER[i] as ShoulderKey;
    if (t > b.t) continue;
    const a = SHOULDER[i - 1] as ShoulderKey;
    const u = easeInOut((t - a.t) / (b.t - a.t));
    return {
      t,
      near: lerp(a.near, b.near, u),
      arm: lerp(a.arm, b.arm, u),
      far: lerp(a.far, b.far, u),
      bow: lerp(a.bow, b.bow, u),
    };
  }
  return last;
}

/** Turns `p` about `about` by `deg`, both in the stage. */
function turn(p: Point, about: Point, deg: number): Point {
  const a = deg * D2R;
  const dx = p.x - about.x;
  const dy = p.y - about.y;
  return { x: about.x + dx * Math.cos(a) - dy * Math.sin(a), y: about.y + dx * Math.sin(a) + dy * Math.cos(a) };
}

/**
 * He loosens the free shoulder. `k` is the character's scale, so the movement grows with him on a
 * phone instead of shrinking away.
 *
 * The free arm is rolled by turning its hand target about its own shoulder, which lets the existing
 * two-bone solve find the elbow; the bow arm only counters a little, and the bow itself tips by at
 * most a degree about the grip, so the riser stays in the paw and the bow stays upright.
 */
export function loosenShoulders(p: Pose, t: number, k: number, shoulders: { bow: Point; draw: Point }): Pose {
  const c = sampleShoulder(t);
  const lift = (pct: number) => ({ x: 0, y: (pct / 100) * ARM * k });
  const drawShoulder = { x: shoulders.draw.x, y: shoulders.draw.y };
  return {
    ...p,
    shoulder: { draw: lift(c.near), bow: lift(c.far) },
    hand: { ...p.hand, draw: turn(p.hand.draw, drawShoulder, c.arm) },
    bow: { ...p.bow, rot: p.bow.rot + c.bow },
  };
}

/**
 * How the glance is performed. The provisional one below moves the eyes and tilts the head, because
 * every head asset in the rig is drawn at one angle and there is no front-facing art to swap to.
 * When that art arrives it becomes another driver with the same shape, and nothing in the schedule,
 * the idle or the timer has to know.
 */
export interface GlanceDriver {
  readonly name: string;
  readonly durationMs: number;
  /** `swagger` runs 0 to 1 with how well the round is going, and may be ignored. */
  apply(p: Pose, t: number, swagger?: number): Pose;
}

const GLANCE_MS = 1500;
/** When his eyes close, and for how long: two quick blinks while he waits on you. */
const GLANCE_BLINKS: [number, number][] = [
  [620, 95],
  [855, 95],
];

/**
 * Provisional glance: the pupils come back toward the viewer, the head counters a little and dips,
 * and he blinks twice before looking away again.
 *
 * This is NOT a head turn. The head keeps its painted three-quarter angle throughout; only the eye
 * sprite slides and the whole head group tilts a few degrees. It reads as "he just looked at you"
 * and nothing more, which is the most the present art can honestly do.
 */
export const pupilGlance: GlanceDriver = {
  name: 'pupil',
  durationMs: GLANCE_MS,
  apply(p, t, swagger = 0) {
    // in, hold, out
    const into = easeInOut(clamp(t / 260));
    const out = easeInOut(clamp((t - (GLANCE_MS - 320)) / 320));
    const u = into * (1 - out);
    const blinking = GLANCE_BLINKS.some(([from, len]) => t >= from && t < from + len);
    // A good round tips the same gesture from "are you going to shoot?" toward "go on then".
    // It is the one expression in the set that can carry it: a deeper tilt, the eyes a shade
    // further round, and the smirk arriving sooner and staying.
    const k = clamp(swagger);
    return {
      ...p,
      rot: { ...p.rot, head: p.rot.head - (4.2 + 1.6 * k) * u },
      face: {
        ...p.face,
        eye: blinking && p.face.eye === 'open' ? 'blink' : p.face.eye,
        mouth: u > 0.6 - 0.25 * k ? 'smirk' : p.face.mouth,
        look: { x: lerp(p.face.look.x, -1.5 - 0.3 * k, u), y: lerp(p.face.look.y, 0.35, u) },
      },
    };
  },
};

/**
 * The true camera glance: he turns his head out of its painted three-quarter angle, through a
 * foreshortened intermediate, to face the player; holds there with his brows up; and turns back.
 *
 * The turn itself is three drawings, not an interpolation, so the schedule below is the whole
 * animation. Two things make that read as motion rather than as a slideshow:
 *
 *   * The intermediate is on screen for about 87 ms at each end -- long enough to be seen, short
 *     enough that the eye fills in the rest. Going straight from 3/4 to front reads as a snap.
 *   * Nothing else about him changes. Body, bow, feet and the feather's own clock all carry on,
 *     so only his head moves, which is exactly what a glance is.
 *
 * The face stays live at every angle: each view has its own eye, brow and mouth sprites hung on
 * its own markers, so he can blink while facing you without the head art knowing anything about it.
 */
const TURN_OUT_MS = 260;
const TURN_BACK_MS = 320;
/** How long the intermediate drawing is held at each end of the turn. */
const STEP_MS = 87;

/** Which head is on screen at `t`, and which marker set the face hangs on. */
export function glanceView(t: number): HeadView {
  if (t < STEP_MS) return 'base';
  if (t < 2 * STEP_MS) return 'turn25';
  const back = GLANCE_MS - TURN_BACK_MS;
  if (t < back + TURN_BACK_MS / 3) return 'front';
  if (t < back + (2 * TURN_BACK_MS) / 3) return 'turn25';
  return t < GLANCE_MS ? 'base' : 'base';
}

/**
 * Where each blink is in its own little arc. A blink is not a switch: the lid comes half down,
 * shuts, and comes half up again, which at 25/45/25 ms is the difference between a blink and a
 * dropped frame.
 */
function lid(t: number): 'open' | 'half' | 'closed' | null {
  for (const [from] of GLANCE_BLINKS) {
    const d = t - from;
    if (d < 0 || d >= 95) continue;
    return d < 25 ? 'half' : d < 70 ? 'closed' : 'half';
  }
  return null;
}

export const cameraGlance: GlanceDriver = {
  name: 'turn',
  durationMs: GLANCE_MS,
  apply(p, t, swagger = 0) {
    const view = glanceView(t);
    if (view === 'base') return p;
    const front = view === 'front';
    // Brows stay neutral while he is turning and come up once he has arrived: the lift is the
    // question he is asking, and asking it mid-turn makes him look startled instead.
    const holding = front && t >= TURN_OUT_MS && t < GLANCE_MS - TURN_BACK_MS;
    const state = lid(t) ?? 'open';
    const k = clamp(swagger);
    return {
      ...p,
      headView: view,
      face: {
        ...p.face,
        eye: `${view}_${state}`,
        // A good round brings the brow up sooner and keeps it up through the turn back: the
        // same look, worn with more front.
        brow: holding || (front && k > 0.5) ? `${view}_raised` : `${view}_neutral`,
        mouth: `${view === 'front' ? 'front' : 'turn25'}_flat`,
        // Facing the player, the painted eyes already look straight out; sliding them as well
        // would aim him off your shoulder.
        look: { x: lerp(p.face.look.x, 0, 0.6), y: lerp(p.face.look.y, 0, 0.6) },
      },
    };
  },
};
