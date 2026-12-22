/**
 * The hoof scrape: where the leg is at each moment of one paw at the dirt.
 *
 * Everything here is worked out in character space -- the same coordinates `rig.json` places parts
 * in -- and handed to the caller to put into the stage. The ground is a line, the hoof is a curved
 * sole, and the one rule the whole file exists to keep is that the part of the sole which is
 * lowest, at whatever angle the hoof is held, is the part that touches the ground. Pick a single
 * "toe" point instead and the hoof either floats or sinks as it tips.
 */

import cal from '../impatience.calibration.json';
import { clamp, D2R, easeInOut, easeOut, lerp, type Point } from '../math';
import type { LegPose } from '../rig';

type Side = 'near' | 'far';

interface LegCal {
  joints: { hip: [number, number]; knee: [number, number]; ankle: [number, number] };
  soleHull?: [number, number][];
  soleFlatContactX?: [number, number];
  hoofFullWidthX?: [number, number];
  toeOffsetFromAnkleWide?: [number, number];
}

const legCal = (side: Side) => (cal.legs as unknown as Record<string, LegCal>)[side] as LegCal;

/**
 * The underside of the hoof, as offsets from the ankle. Measured from the art's own alpha, so it
 * follows the real rounded sole rather than a guessed toe.
 */
function hull(side: Side): [number, number][] {
  const c = legCal(side);
  if (c.soleHull?.length) return c.soleHull;
  // Older calibration: fall back to the single front-bottom corner, which is right at a dug-in
  // angle and a little high when the hoof is flat.
  const t = c.toeOffsetFromAnkleWide ?? [20.7, 20.4];
  return [
    [0, t[1]],
    [t[0], t[1]],
  ];
}

/** The widest the hoof gets, in stage units: what the dust cloud is sized against. */
export function hoofWidth(side: Side): number {
  const w = legCal(side).hoofFullWidthX;
  return w ? w[1] - w[0] : 39.8;
}

/** Where the leg stands when he is doing nothing, in character space. */
export const restAnkle = (side: Side): Point => {
  const [x, y] = legCal(side).joints.ankle;
  return { x, y };
};

/**
 * The line the sole rests on. Not `groundY`: the art has a couple of transparent rows below the
 * hoof, so its lowest painted pixel sits a shade under half a unit above the nominal ground. Taking
 * the line from the resting leg itself is what makes a scrape at pitch zero land exactly where the
 * ordinary planted sprite draws, which is the whole reason the swap cannot be seen.
 */
function groundOf(side: Side): number {
  let deepest = 0;
  for (const [, dy] of hull(side)) deepest = Math.max(deepest, dy);
  return restAnkle(side).y + deepest;
}

/**
 * Puts the hoof on the ground at `contactX`, tipped by `pitch` degrees, and says where the ankle has
 * to be for that to be true.
 *
 * Of every point on the sole, the one that ends up lowest once the hoof is turned is the one that
 * meets the dirt; the ankle is then simply however far above the ground that point demands. So the
 * hoof rolls from heel to toe as it digs in, which is what the eye is checking without knowing it.
 */
export function plant(side: Side, ankleX: number, pitch: number): { ankle: Point; contact: Point } {
  const a = pitch * D2R;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  let bestY = Number.NEGATIVE_INFINITY;
  let bestX = 0;
  for (const [dx, dy] of hull(side)) {
    const y = dx * sin + dy * cos;
    if (y <= bestY) continue;
    bestY = y;
    bestX = dx * cos - dy * sin;
  }
  const ground = groundOf(side);
  return { ankle: { x: ankleX, y: ground - bestY }, contact: { x: ankleX + bestX, y: ground } };
}

export const SCRAPE_MS = 1180;

/**
 * How far the hoof travels, in stage units, measured from where it rests.
 *
 * Deliberately lopsided. A bull pawing reaches a little and drags a lot, and here the asymmetry
 * also earns its keep twice over: the short reach keeps the near hoof from sliding across the far
 * one and muddling his silhouette, and the long drag is the half that throws the dirt, so the
 * readable part of the gesture is the part we have the most room for.
 */
const REACH = 4;
const DRAG = -14;
/**
 * How high the hoof comes up. Generous on purpose: his two hooves stand close enough that a hoof
 * swung forward at standing height lands on top of the other one and the pair read as one lump, so
 * the gesture is carried by lifting clear rather than by reaching out.
 */
const LIFT = 18;
/**
 * The steepest the hoof is tipped. The build script measures how far it can turn before the shank's
 * cut edge stops being covered by the rotated hoof and reports 19 degrees; this stays inside that.
 */
const DIG = 18;

/**
 * How far his weight sinks over the supporting leg at each stage of the paw, in character units.
 *
 * Not decoration. A standing leg here is already at full stretch -- hip to hoof is exactly the two
 * bones laid end to end -- so a hoof dragged backwards along the ground cannot be reached at all
 * unless the body comes down to meet it. Giving him that dip is both what makes the reach possible
 * and what the eye expects: weight shifting onto the other leg is the whole reason the first one is
 * free to paw.
 */
const DIP: [number, number][] = [
  [0, 0],
  [180, 0.8],
  [355, 1.2],
  [470, 2.2],
  [820, 3.0],
  [985, 1.2],
  [SCRAPE_MS, 0],
];

function dipAt(t: number): number {
  const last = DIP[DIP.length - 1] as [number, number];
  if (t >= last[0]) return last[1];
  for (let i = 1; i < DIP.length; i++) {
    const b = DIP[i] as [number, number];
    if (t > b[0]) continue;
    const a = DIP[i - 1] as [number, number];
    return lerp(a[1], b[1], easeInOut(clamp((t - a[0]) / (b[0] - a[0]))));
  }
  return 0;
}

interface Phase {
  until: number;
  /** Airborne: the ankle is placed directly. Grounded: the sole is kept on the dirt. */
  air?: (u: number) => { ankle: Point; pitch: number };
  ground?: (u: number) => { x: number; pitch: number };
}

/**
 * One paw: he picks the hoof up, swings it out, sets the toe down, drags it back through the dirt,
 * lifts clear and puts it down again exactly where it started.
 *
 * The last frame is the resting pose to the unit, which is what lets the split leg be swapped back
 * for the ordinary planted sprite without anything being seen to move.
 */
function cycle(side: Side): Phase[] {
  const rest = restAnkle(side);
  const lift = (dy: number, dx: number) => ({ x: rest.x + dx, y: rest.y - dy });
  return [
    // up off the ground, toe rolling forward as it leaves
    { until: 180, air: (u) => ({ ankle: lift(LIFT * 0.85 * easeOut(u), 1.2 * u), pitch: lerp(0, -7, easeOut(u)) }) },
    // carried forward, hanging loose
    {
      until: 355,
      air: (u) => ({
        ankle: lift(lerp(11.5, 13.5, easeInOut(u)), lerp(1.5, REACH + 2, easeInOut(u))),
        pitch: lerp(-7, -11, u),
      }),
    },
    // toe swings down and bites
    {
      until: 470,
      air: (u) => ({
        ankle: lift(lerp(13.5, 0, easeInOut(u)), lerp(REACH + 2, REACH, u)),
        pitch: lerp(-11, 13, easeInOut(u)),
      }),
    },
    // the rake: sole stays on the dirt the whole way back, digging in as it goes
    { until: 820, ground: (u) => ({ x: rest.x + lerp(REACH, DRAG, easeInOut(u)), pitch: lerp(13, DIG, easeOut(u)) }) },
    // off the ground again and swung home
    {
      until: 985,
      air: (u) => ({
        ankle: lift(lerp(0, 9, easeOut(u)), lerp(DRAG, DRAG * 0.4, u)),
        pitch: lerp(DIG, 3, easeInOut(u)),
      }),
    },
    {
      until: SCRAPE_MS,
      air: (u) => ({
        ankle: lift(lerp(9, 0, easeInOut(u)), lerp(DRAG * 0.4, 0, easeInOut(u))),
        pitch: lerp(3, 0, easeInOut(u)),
      }),
    },
  ];
}

export interface PawFrame {
  legs: { near: LegPose; far: LegPose };
  /** How far his weight settles, in character units, to be added to the pose's body offset. */
  body: Point;
  /** Where the sole is touching, or null while the hoof is in the air. */
  contact: Point | null;
  /** True on the single frame the hoof first bites, which is the cue to raise dust. */
  bite: boolean;
}

/**
 * The whole leg pair at time `t` into a scrape. The supporting leg is handed back at its resting
 * ankle rather than left out, so it is pinned to its own mark in the stage and cannot be dragged
 * along when he shifts his weight over it.
 */
export function pawFrame(t: number, side: Side, last: number): PawFrame {
  const other: Side = side === 'near' ? 'far' : 'near';
  const phases = cycle(side);
  let from = 0;
  let out: { ankle: Point; pitch: number } | null = null;
  let contact: Point | null = null;
  let grounded = false;
  for (const ph of phases) {
    if (t > ph.until) {
      from = ph.until;
      continue;
    }
    const u = clamp((t - from) / (ph.until - from));
    if (ph.ground) {
      const g = ph.ground(u);
      const p = plant(side, g.x, g.pitch);
      out = { ankle: p.ankle, pitch: g.pitch };
      contact = p.contact;
      grounded = true;
    } else if (ph.air) {
      out = ph.air(u);
    }
    break;
  }
  if (!out) out = { ankle: restAnkle(side), pitch: 0 };
  const supporting: LegPose = { ankle: restAnkle(other), pitch: 0 };
  // The bite is the first frame of the rake, found by the phase boundary rather than by watching
  // for the hoof to be low, so a long frame cannot step straight over it and leave a silent scrape.
  const bite = grounded && last <= 470 && t > 470;
  const dip = dipAt(t);
  return {
    // A touch of lean onto the standing leg goes with the dip; enough to shift his weight, not
    // enough to move the bow in his other hand.
    body: { x: side === 'near' ? dip * 0.4 : dip * -0.4, y: dip },
    legs:
      side === 'near'
        ? { near: { ankle: out.ankle, pitch: out.pitch }, far: supporting }
        : { near: supporting, far: { ankle: out.ankle, pitch: out.pitch } },
    contact,
    bite,
  };
}

/** The two legs standing still, which is what every pose that is not scraping would draw anyway. */
export const plantedLegs = (): { near: LegPose; far: LegPose } => ({
  near: { ankle: restAnkle('near'), pitch: 0 },
  far: { ankle: restAnkle('far'), pitch: 0 },
});
