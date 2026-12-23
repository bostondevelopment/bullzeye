/**
 * The bullseye stomp: what he does once the arrow is in the gold.
 *
 * It is the same machinery as the impatient scrape -- the split leg, the measured sole, the dust --
 * pointed at the opposite feeling. Where the scrape drags backward and digs in, this drives
 * straight down twice and throws the dirt out both ways.
 *
 * It plays over the reaction the shot already settled into, so the arms, face and bow are untouched:
 * this adds legs and a weight shift, nothing else. It changes no score, and it is the only thing in
 * this folder that runs while a result is on screen.
 */

import { fidgetArtReady } from '../assets';
import type { Point } from '../math';
import { clamp, easeInOut, easeOut, lerp } from '../math';
import type { LegPose, Pose } from '../rig';
import { createDust } from './dust';
import { hoofWidth, plant, plantedLegs, restAnkle } from './legs';

type Side = 'near' | 'far';

export const STOMP_MS = 760;

/** How high the hoof comes up for the first strike, in character units. */
const RAISE = 21;
/** And for the small second one. */
const HOP = 8;

/** The two instants the hoof is driven into the ground. Each throws dust. */
const STRIKE = [320, 500] as const;

/**
 * How far his weight sinks at each stage, in character units; negative lifts him.
 *
 * He rises as the hoof comes up, drops hard as it lands, rebounds, and lands a second lighter time.
 * Without this the leg moves and the bull does not, which reads as a puppet.
 */
const DIP: [number, number][] = [
  [0, 0],
  [170, -1.3],
  [250, -1.3],
  [STRIKE[0], 2.8],
  [400, 0.5],
  [430, 0.1],
  [STRIKE[1], 1.9],
  [580, 0.4],
  [STOMP_MS, 0],
];

function curve(keys: [number, number][], t: number): number {
  const last = keys[keys.length - 1] as [number, number];
  if (t >= last[0]) return last[1];
  for (let i = 1; i < keys.length; i++) {
    const b = keys[i] as [number, number];
    if (t > b[0]) continue;
    const a = keys[i - 1] as [number, number];
    return lerp(a[1], b[1], easeInOut(clamp((t - a[0]) / (b[0] - a[0]))));
  }
  return 0;
}

interface Phase {
  until: number;
  /** Height above the resting ankle, and the hoof's pitch. */
  at: (u: number) => { lift: number; dx: number; pitch: number };
}

/**
 * One celebration. The hoof is flat at both landings -- a stamp is the whole sole at once, unlike
 * the scrape, which rolls onto its toe -- so `plant` at pitch zero puts it exactly where the
 * ordinary painted leg draws, and the swap back at the end cannot be seen.
 */
const PHASES: Phase[] = [
  { until: 170, at: (u) => ({ lift: RAISE * easeOut(u), dx: 1.5 * u, pitch: -6 * easeOut(u) }) },
  { until: 250, at: () => ({ lift: RAISE, dx: 1.5, pitch: -6 }) },
  // down hard, the hoof levelling as it goes so it lands flat
  { until: STRIKE[0], at: (u) => ({ lift: RAISE * (1 - u * u), dx: lerp(1.5, 0, u), pitch: lerp(-6, 0, u) }) },
  { until: 430, at: (u) => ({ lift: HOP * Math.sin(u * Math.PI) * 0.9, dx: 0, pitch: 0 }) },
  { until: STRIKE[1], at: (u) => ({ lift: HOP * 0.55 * (1 - u * u), dx: 0, pitch: 0 }) },
  { until: STOMP_MS, at: () => ({ lift: 0, dx: 0, pitch: 0 }) },
];

export interface StompFrame {
  legs: { near: LegPose; far: LegPose };
  body: Point;
  /** Where the sole met the ground, on the frames it did. */
  contact: Point | null;
  /** True on the one frame each strike lands. */
  hit: boolean;
}

export function stompFrame(t: number, side: Side, last: number): StompFrame {
  const other: Side = side === 'near' ? 'far' : 'near';
  const rest = restAnkle(side);
  let from = 0;
  let out = { lift: 0, dx: 0, pitch: 0 };
  for (const ph of PHASES) {
    if (t > ph.until) {
      from = ph.until;
      continue;
    }
    out = ph.at(clamp((t - from) / (ph.until - from)));
    break;
  }
  // Grounded whenever the hoof is down: solve from the sole so it sits on the dirt exactly.
  const grounded = out.lift <= 0.001;
  const planted = plant(side, rest.x + out.dx, out.pitch);
  const ankle: Point = grounded ? planted.ankle : { x: rest.x + out.dx, y: rest.y - out.lift };
  // Found by the phase boundary, not by watching the hoof get low, so a long frame cannot step
  // over a strike and leave it silent.
  const hit = STRIKE.some((s) => last < s && t >= s);
  const dip = curve(DIP, t);
  return {
    legs:
      side === 'near'
        ? { near: { ankle, pitch: out.pitch }, far: { ankle: restAnkle(other), pitch: 0 } }
        : { near: { ankle: restAnkle(other), pitch: 0 }, far: { ankle, pitch: out.pitch } },
    body: { x: side === 'near' ? dip * 0.25 : dip * -0.25, y: dip },
    contact: grounded ? planted.contact : null,
    hit,
  };
}

export interface StompOptions {
  dustBack: SVGElement;
  dustFront: SVGElement;
  at: (p: Point) => Point;
  k: number;
  side?: Side;
  /** Called as each strike lands. */
  onStrike?(): void;
}

export interface Stomp {
  /** Begin, if not already going. */
  start(): void;
  /** Called once a frame with the pose the reveal would otherwise draw. */
  frame(base: Pose, dt: number): Pose;
  /** Stop at once and sweep up. */
  cancel(): void;
  readonly active: boolean;
  destroy(): void;
}

export function createStomp(o: StompOptions): Stomp {
  const side: Side = o.side ?? 'near';
  const dust = createDust({ back: o.dustBack, front: o.dustFront, hoofWidth: hoofWidth(side) * o.k });
  let t = -1;
  // The stamp swaps the painted leg for the split pieces, exactly as the scrape does, so it cannot
  // run until they are known to have decoded. Without them he simply enjoys his bullseye quietly.
  let ready = false;
  void fidgetArtReady().then((ok) => {
    ready = ok;
  });

  const stop = () => {
    t = -1;
    dust.clear();
  };

  return {
    start() {
      if (t >= 0 || !ready) return;
      t = 0;
    },

    frame(base, dt) {
      dust.step(dt);
      if (t < 0) return base;
      const was = t;
      t += dt;
      if (was > 0 && t >= STOMP_MS) {
        // The last frame is the resting pose, so there is nothing to ease back from.
        t = -1;
        return base;
      }
      const f = stompFrame(t, side, was);
      if (f.hit && f.contact) {
        const p = o.at(f.contact);
        dust.stomp(p.x, p.y);
        o.onStrike?.();
      }
      return {
        ...base,
        body: { x: base.body.x + f.body.x * o.k, y: base.body.y + f.body.y * o.k },
        legs: {
          near: { ...f.legs.near, ankle: o.at(f.legs.near.ankle) },
          far: { ...f.legs.far, ankle: o.at(f.legs.far.ankle) },
        },
      };
    },

    cancel: stop,
    get active() {
      return t >= 0;
    },
    destroy: stop,
  };
}

export { plantedLegs };
