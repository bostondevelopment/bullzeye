/**
 * What the bird is doing, as a pure function of time.
 *
 * Nothing here touches the DOM or the clock. A plan is a list of segments; sampling a plan at a
 * number of milliseconds gives back one frame and one placement. That is what lets the browser
 * tests assert on a departure without rendering it, and what keeps the lab's frame-stepping and
 * the game's animation loop showing exactly the same thing.
 *
 * Two tracks run side by side and are deliberately kept apart:
 *
 *   - the *sprite* track, which picture is showing;
 *   - the *world* track, where the bird is on the stage.
 *
 * Mixing them is what makes feet slide. While the bird is perched the world track is frozen and
 * the sprite is pinned by its toes to one point on the rim, so the feet cannot move however much
 * the body does. Once it is flying the sprite is pinned by its chest to a point on a path. The
 * handover between the two is `grip`, and because it is a number rather than a switch, the change
 * is continuous by construction: there is no frame where the bird is in two places.
 */

import {
  cruiseYaw,
  type Frame,
  flightKey,
  frameOf,
  PHASES,
  type Phase,
  perchKey,
  type Side,
  sizeOf,
  turnRoute,
  type Yaw,
} from './frames';

export interface Point {
  x: number;
  y: number;
}

/** Where and how to draw the bird at one moment, in stage units. */
export interface BirdPlacement {
  frame: Frame;
  /** The top-left of the sprite. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** 1 while the toes own the position, 0 while the chest does. Shown by the lab, not by the game. */
  grip: number;
  /** Where the toes are, whether or not they are carrying the bird. For the lab's anchor overlay. */
  foot: Point | null;
  /** Where the chest is. */
  torso: Point | null;
  /** 0 once the bird has flown out of the scene. */
  opacity: number;
  /** The point the placement was registered on: the toes when gripping, the head when flying. */
  at: Point;
}

/** One step of a hand-authored sequence. */
interface Step {
  frame: string;
  ms: number;
  /** 1 pinned by the toes to the perch, 0 carried by the head along the path. Held for the step. */
  grip?: number;
  /**
   * Where the grip has got to by the end of the step, if it changes during it.
   *
   * Letting go has to happen somewhere, and which frame it happens on is an art decision, not an
   * implementation detail: the toes leave the rim during the push, and they take hold during the
   * reach. Saying so per step keeps both of those readable here instead of implied by the order.
   */
  gripTo?: number;
}

type Segment =
  | {
      kind: 'steps';
      steps: Step[];
      ms: number;
      /**
       * Where the head is while this segment is not fully gripping, as a function of how far
       * through the segment we are.
       *
       * Without this each frame would be placed against its own pose's idea of where its head sits
       * over the perch, and those differ -- so letting go would walk the bird sideways by the
       * difference between two poses rather than along a path. One track for the whole segment is
       * what makes the push, the lift and the climb join up.
       */
      air?: (u: number) => Point;
    }
  | {
      kind: 'fly';
      ms: number;
      /** The heading over the segment, as a list of yaws to pass through in order. */
      yaws: Yaw[];
      /** Where the chest is, at local time 0..1. */
      path: (u: number) => Point;
      /** Fades the bird out over the last part of the segment, for a departure. */
      fadeFrom?: number;
    };

export interface Plan {
  name: string;
  segments: Segment[];
  ms: number;
  /** The point on the rim the toes hold. Every planted frame is placed against this. */
  perch: Point;
}

/** One beat of the wing, in milliseconds. 12 fps is where the drop's own timings sit. */
export const BEAT_MS = 84;
/** How long one whole wingbeat takes. */
export const WINGBEAT_MS = BEAT_MS * PHASES.length;

const ease = (u: number) => u * u * (3 - 2 * u);
const easeOut = (u: number) => 1 - (1 - u) * (1 - u);
const easeIn = (u: number) => u * u;
const clamp01 = (u: number) => (u < 0 ? 0 : Math.min(u, 1));

function steps(list: Step[], air?: (u: number) => Point): Segment {
  const ms = list.reduce((t, s) => t + s.ms, 0);
  return air ? { kind: 'steps', steps: list, ms, air } : { kind: 'steps', steps: list, ms };
}

function plan(name: string, perch: Point, segments: Segment[]): Plan {
  return { name, perch, segments, ms: segments.reduce((t, s) => t + s.ms, 0) };
}

/**
 * The beat of the wing at `ms`, counted from the plan's start rather than from the segment's.
 *
 * The drop's manifest is explicit that yaw and flap are separate tracks, and this is where that is
 * honoured: a turn changes the heading without touching the cadence, so the bird never stalls
 * mid-wingbeat because it happened to start turning.
 */
export function phaseAt(ms: number): Phase {
  const i = Math.floor(ms / BEAT_MS) % PHASES.length;
  return PHASES[(i + PHASES.length) % PHASES.length] as Phase;
}

// ---------------------------------------------------------------------------
// the sequences, in the order the drop's manifest lists them

const PERCH_HOLD = 240;

/** Sitting there. One frame, held; the life comes from the idle actions that interrupt it. */
export function perchedPlan(side: Side, perch: Point): Plan {
  return plan(`perched/${side}`, perch, [steps([{ frame: perchKey(side), ms: PERCH_HOLD, grip: 1 }])]);
}

/** A blink: two frames, the eye shut for a moment. The body does not move at all. */
export function blinkPlan(side: Side, perch: Point): Plan {
  return plan(`blink/${side}`, perch, [
    steps([
      { frame: perchKey(side), ms: 120, grip: 1 },
      { frame: `look/${side}_blink`, ms: 130, grip: 1 },
      { frame: perchKey(side), ms: 120, grip: 1 },
    ]),
  ]);
}

/** A chirp. Sparing, because a bird that chirps constantly is a distraction. */
export function chirpPlan(side: Side, perch: Point): Plan {
  return plan(`chirp/${side}`, perch, [
    steps([
      { frame: perchKey(side), ms: 120, grip: 1 },
      { frame: `look/${side}_chirp`, ms: 150, grip: 1 },
      { frame: perchKey(side), ms: 120, grip: 1 },
    ]),
  ]);
}

/**
 * A look round: the head turns to the front, then across, then back. The body never turns and the
 * feet never move, which is the whole point of having separate head frames.
 */
export function lookPlan(side: Side, perch: Point): Plan {
  const across = side === 'right' ? 'left' : 'right';
  return plan(`look/${side}`, perch, [
    steps([
      { frame: perchKey(side), ms: 180, grip: 1 },
      { frame: `look/${side}_body_front_head`, ms: 240, grip: 1 },
      { frame: `look/${side}_body_${across}_head`, ms: 380, grip: 1 },
      { frame: `look/${side}_body_front_head`, ms: 240, grip: 1 },
      { frame: perchKey(side), ms: 180, grip: 1 },
    ]),
  ]);
}

/**
 * Turning on the spot, through the eight perched views. Used when the bird should end up facing
 * the other way without flying, and as the lab's way of showing all eight at once.
 */
export function perchTurnPlan(from: Side, to: Side, via: 'front' | 'rear', perch: Point): Plan {
  const mid = via === 'front' ? 'front' : 'rear';
  const order =
    from === 'right'
      ? ['right', `${mid}_right`, mid, `${mid}_left`, 'left']
      : ['left', `${mid}_left`, mid, `${mid}_right`, 'right'];
  return plan(`perchTurn/${from}->${to}/${via}`, perch, [
    steps(order.map((n) => ({ frame: `perch/${n}`, ms: 150, grip: 1 }))),
  ]);
}

/**
 * A good look round: out through the front or the back, a beat at the far end, and back again.
 *
 * It ends facing exactly where it started, and that is the point rather than a shortcut. Which
 * way the bird faces decides which way it launches -- `takeoffPlan` sends a left-facing bird 280
 * units to the left -- and the archer is on the left. A bird that turned and stayed turned would,
 * on the next shot, fly straight across Bully as he looses the arrow. Turning round and settling
 * back is the thing an idling bird actually does, and it leaves the departure alone.
 *
 * Between the two `via` routes this reaches all eight perched views.
 */
export function perchShufflePlan(side: Side, via: 'front' | 'rear', perch: Point): Plan {
  const mid = via === 'front' ? 'front' : 'rear';
  const other = side === 'right' ? 'left' : 'right';
  const out = [`${mid}_${side}`, mid, `${mid}_${other}`, other];
  const order = [side, ...out, ...out.slice(0, -1).reverse(), side];
  // A beat at the far end, so it reads as having looked at something rather than swept past it.
  const hold = (n: string) => (n === `perch/${other}` ? 260 : 150);
  return plan(`perchShuffle/${side}/${via}`, perch, [
    steps(order.map((n) => ({ frame: `perch/${n}`, ms: hold(`perch/${n}`), grip: 1 }))),
  ]);
}

/**
 * Leaving: crouch, wings open, push, lift, climb, and away into the flight loop.
 *
 * `grip` falls from 1 to 0 across the push and the lift rather than at one step boundary. The
 * drop's QA warns that the wing-opening sprite "already appears close to airborne", and it is
 * right -- its toes are drawn tucked up. So the toes keep carrying the bird through the crouch and
 * the opening, the handover happens over the push and the lift, where the art really does leave
 * the rim, and the world track only starts moving once the push has begun.
 */
export function takeoffPlan(side: Side, perch: Point, opts: TakeoffOptions = {}): Plan {
  const away = side === 'right' ? 1 : -1;
  const { rise = 52, run = 280, ms: flyMs = 1300 } = opts;
  const yaw = cruiseYaw(side);

  // Where the head is once the toes have gone. It starts from the pushing pose's own head
  // position -- so the handover begins where the sprite already is -- and drifts up and away over
  // the last third of the launch, which is the bird actually leaving rather than the pose doing it
  // for free. The departure path then picks up from exactly here.
  const from = headOverPerch(`takeoff/${side}/03_push`, perch);
  const start = { x: from.x + away * 14, y: from.y - 16 };
  const launch = steps(
    [
      { frame: perchKey(side), ms: 180, grip: 1 },
      { frame: `takeoff/${side}/01_crouch`, ms: 150, grip: 1 },
      { frame: `takeoff/${side}/02_open`, ms: 110, grip: 1 },
      { frame: `takeoff/${side}/03_push`, ms: 90, grip: 1, gripTo: 0.45 },
      { frame: `takeoff/${side}/04_lift`, ms: 90, grip: 0.45, gripTo: 0 },
      { frame: `takeoff/${side}/05_climb`, ms: 110, grip: 0 },
    ],
    (u) => {
      // nothing moves until the push; `0.64` is where that step starts in the list above
      const k = easeIn(clamp01((u - 0.64) / 0.36));
      return { x: from.x + (start.x - from.x) * k, y: from.y + (start.y - from.y) * k };
    },
  );
  const fly: Segment = {
    kind: 'fly',
    ms: flyMs,
    yaws: [yaw],
    fadeFrom: 0.62,
    path: (u) => ({
      x: start.x + away * run * ease(u),
      y: start.y - rise * easeOut(u),
    }),
  };
  return plan(`takeoff/${side}`, perch, [launch, fly]);
}

export interface TakeoffOptions {
  /**
   * How far the bird climbs over the departure, in stage units.
   *
   * Deliberately small. The stage is only about 300 units tall and the rim sits near the top of
   * it, so a bird that climbs as far as it travels leaves through the ceiling a third of the way
   * through its own departure. Going mostly sideways keeps it in frame long enough to read as
   * flying away rather than vanishing.
   */
  rise?: number;
  /** How far it travels sideways. */
  run?: number;
  ms?: number;
}

/**
 * Where one frame's head sits when that frame's toes are on the perch.
 *
 * Every join between standing and flying is worked out from this, so a path always begins where
 * the sprite already is. Guessing a start instead is the usual cause of a bird that jerks as it
 * leaves the rim or snaps onto it as it lands.
 */
function headOverPerch(key: string, perch: Point): Point {
  const f = frameOf(key);
  const [w, h] = sizeOf(f);
  const foot = f.footAnchor ?? f.anchor;
  const torso = f.torsoAnchor ?? f.anchor;
  return { x: perch.x + (torso[0] - foot[0]) * w, y: perch.y + (torso[1] - foot[1]) * h };
}

/**
 * Coming back: the loop in, then approach, brake, reach, contact, settle, perched.
 *
 * `side` is which way the bird is facing, exactly as it is everywhere else here, and a bird flies
 * the way it is facing. So a left-facing landing travels leftward, which means it comes in from
 * the right -- the opposite side from the one it ends up looking at. Getting this backwards is
 * what had the bird flying home tail-first: right-facing art carried leftward across the sky.
 *
 * `grip` climbs back to 1 across the reach and the contact. The reach frame is the one with the
 * toes stretched out and nothing under them yet, so it is still flown about the chest; by contact
 * the toes are carrying the bird and are pinned to the rim, and they stay pinned through the
 * settle. That is what holds the contact point still while the wings fold.
 */
export function landingPlan(side: Side, perch: Point, opts: LandingOptions = {}): Plan {
  // the side of the sky it comes out of: the opposite of the way it will be facing
  const from = side === 'right' ? -1 : 1;
  const { rise = 52, run = 280, ms: flyMs = 1300 } = opts;
  const yaw = cruiseYaw(side);
  const end = { ...headOverPerch(`landing/${side}/03_reach`, perch) };
  end.x += from * 14;
  end.y -= 16;

  const fly: Segment = {
    kind: 'fly',
    ms: flyMs,
    yaws: [yaw],
    // eased at both ends: the bird comes in at a steady clip and slows onto the rim, rather than
    // appearing at full tilt and stopping dead
    path: (u) => ({
      x: end.x + from * run * (1 - ease(u)),
      y: end.y - rise * (1 - ease(u)),
    }),
  };
  const onto = headOverPerch(`landing/${side}/03_reach`, perch);
  const touch = steps(
    [
      { frame: `landing/${side}/01_approach`, ms: 110, grip: 0 },
      { frame: `landing/${side}/02_brake`, ms: 120, grip: 0 },
      { frame: `landing/${side}/03_reach`, ms: 110, grip: 0, gripTo: 1 },
      { frame: `landing/${side}/04_contact`, ms: 120, grip: 1 },
      { frame: `landing/${side}/05_settle`, ms: 140, grip: 1 },
      { frame: perchKey(side), ms: PERCH_HOLD, grip: 1 },
    ],
    // the mirror of the launch: the head comes down onto the rim over the approach and the brake,
    // and by the reach it is where the toes will take over
    (u) => {
      const k = ease(clamp01(u / 0.38));
      return { x: end.x + (onto.x - end.x) * k, y: end.y + (onto.y - end.y) * k };
    },
  );
  return plan(`landing/${side}`, perch, [fly, touch]);
}

export interface LandingOptions {
  rise?: number;
  run?: number;
  ms?: number;
}

/**
 * The whole way home for a bird that left toward `side`: in from that same side, and round on the
 * rim to face the way it started.
 *
 * It flew off to the right and so it comes back from the right, which is the one thing a person
 * watching will have an opinion about. Flying in from the right means flying leftward, and a bird
 * faces the way it flies, so the approach is the left-facing set -- `landing/left` and the 270
 * flight loop -- and it touches down looking left.
 *
 * It cannot be left that way. Which way the bird faces decides which way it launches, a
 * left-facing bird launches 280 units to the left, and the archer is standing on the left: the
 * next shot would send it straight across Bully as he looses. So the landing is followed by a
 * turn on the perch, through the front so its face is to the player while it turns, and the bird
 * ends up exactly as it began. `perchShufflePlan` makes the same point about idling.
 *
 * The landing's own settle holds the arriving pose for a moment before the turn starts, which is
 * the pause a bird takes to look about after it lands, and is worth keeping.
 */
export function homecomingPlan(side: Side, perch: Point, opts: LandingOptions = {}): Plan {
  const facing: Side = side === 'right' ? 'left' : 'right';
  const land = landingPlan(facing, perch, opts);
  const turn = perchTurnPlan(facing, side, 'front', perch);
  return plan(`homecoming/${side}`, perch, [...land.segments, ...turn.segments]);
}

/**
 * Turning round in the air, the long way past the bird's face or the long way past its back.
 *
 * The heading walks the route; the wings keep their own cadence. The path bows outward so the bird
 * carves a curve rather than sliding sideways through the reversal, which is the failure the
 * drop's QA calls out by name.
 */
export function airTurnPlan(
  from: Side,
  to: Side,
  via: 'front' | 'rear',
  perch: Point,
  opts: { radius?: number; ms?: number } = {},
): Plan {
  const { radius = 150, ms = 1250 } = opts;
  const yaws = turnRoute(from, to, via);
  const dir = from === 'right' ? 1 : -1;
  const high = perch.y - 110;
  return plan(`airTurn/${from}->${to}/${via}`, perch, [
    {
      kind: 'fly',
      ms,
      yaws,
      path: (u) => ({
        // a half-circle carried out and back, so the reversal reads as a turn, not a slide
        x: perch.x + dir * radius * Math.sin(u * Math.PI),
        y: high - radius * 0.32 * Math.sin(u * Math.PI) + (via === 'rear' ? -18 : 18) * Math.sin(u * Math.PI),
      }),
    },
  ]);
}

/** Circling at a steady heading, for the lab to show one loop on its own. */
export function flightLoopPlan(yaw: Yaw, perch: Point, ms = WINGBEAT_MS * 3): Plan {
  const at = { x: perch.x, y: perch.y - 110 };
  return plan(`flight/${yaw}`, perch, [{ kind: 'fly', ms, yaws: [yaw], path: () => at }]);
}

// ---------------------------------------------------------------------------
// sampling

/** The yaw a `fly` segment holds at local time `u`, walking its route. */
function yawAt(yaws: Yaw[], u: number): Yaw {
  if (yaws.length === 1) return yaws[0] as Yaw;
  // eased, so the turn starts and finishes gently instead of stepping at a constant rate
  const i = Math.min(yaws.length - 1, Math.floor(ease(clamp01(u)) * yaws.length));
  return yaws[i] as Yaw;
}

/** The step showing at `ms` into a `steps` segment, and how far through it we are. */
function stepAt(list: Step[], ms: number): { step: Step; u: number } {
  let t = 0;
  for (let i = 0; i < list.length; i++) {
    const s = list[i] as Step;
    if (ms < t + s.ms || i === list.length - 1) return { step: s, u: clamp01((ms - t) / s.ms) };
    t += s.ms;
  }
  return { step: list[list.length - 1] as Step, u: 1 };
}

/**
 * Where the bird is at `ms` into `plan`.
 *
 * Past the end of the plan it holds its last moment, so a caller that oversamples by a frame sees
 * the end rather than a wrap-around.
 */
export function sample(p: Plan, ms: number): BirdPlacement {
  const t = Math.max(0, Math.min(p.ms, ms));
  let base = 0;
  let i = 0;
  // the last segment holds the end, so stop one short rather than running off the list
  while (i < p.segments.length - 1 && t >= base + (p.segments[i] as Segment).ms) {
    base += (p.segments[i] as Segment).ms;
    i += 1;
  }
  const seg = p.segments[i] as Segment;
  const local = t - base;

  if (seg.kind === 'steps') {
    const { step, u } = stepAt(seg.steps, local);
    const f = frameOf(step.frame);
    const grip = gripOf(step, u);
    const air = seg.air ? seg.air(clamp01(local / seg.ms)) : pathOfPlanted(p, f);
    return place(f, p.perch, air, grip, 1);
  }

  const u = clamp01(local / seg.ms);
  const f = frameOf(flightKey(yawAt(seg.yaws, u), phaseAt(t)));
  const at = seg.path(u);
  const opacity = seg.fadeFrom === undefined ? 1 : 1 - clamp01((u - seg.fadeFrom) / (1 - seg.fadeFrom));
  return place(f, p.perch, at, 0, opacity);
}

/**
 * The grip at one moment.
 *
 * A step holds its own `grip` unless it names a `gripTo`, in which case it eases across itself.
 * Nothing leaks into the step before or after, so "the feet stay planted until the push" is true
 * of every frame up to the push rather than nearly true of the one before it.
 */
function gripOf(step: Step, u: number): number {
  const from = step.grip ?? 1;
  const to = step.gripTo ?? from;
  return from === to ? from : from + (to - from) * ease(u);
}

/** A planted frame still needs a path point for the blend; its own chest position is the right one. */
function pathOfPlanted(p: Plan, f: Frame): Point {
  const [w, h] = sizeOf(f);
  const foot = f.footAnchor ?? f.anchor;
  const torso = f.torsoAnchor ?? f.anchor;
  return { x: p.perch.x + (torso[0] - foot[0]) * w, y: p.perch.y + (torso[1] - foot[1]) * h };
}

/**
 * Puts one frame on the stage.
 *
 * Two placements are worked out -- one with the toes on the perch, one with the chest on the path
 * -- and `grip` mixes them. At grip 1 the toes are exactly on the rim point whatever the pose does
 * above them; at grip 0 the chest is exactly on the path.
 */
function place(f: Frame, perch: Point, at: Point, grip: number, opacity: number): BirdPlacement {
  const [w, h] = sizeOf(f);
  const foot = f.footAnchor ?? f.anchor;
  const torso = f.torsoAnchor ?? f.anchor;
  const byFoot = { x: perch.x - foot[0] * w, y: perch.y - foot[1] * h };
  const byTorso = { x: at.x - torso[0] * w, y: at.y - torso[1] * h };
  const g = clamp01(grip);
  const x = byTorso.x + (byFoot.x - byTorso.x) * g;
  const y = byTorso.y + (byFoot.y - byTorso.y) * g;
  const reg = { x: at.x + (perch.x - at.x) * g, y: at.y + (perch.y - at.y) * g };
  return {
    frame: f,
    x,
    y,
    w,
    h,
    grip: g,
    foot: f.footAnchor ? { x: x + f.footAnchor[0] * w, y: y + f.footAnchor[1] * h } : null,
    torso: f.torsoAnchor ? { x: x + f.torsoAnchor[0] * w, y: y + f.torsoAnchor[1] * h } : null,
    opacity,
    at: reg,
  };
}

/** Every frame a plan can show, so it can be fetched before the plan starts. */
export function framesOf(p: Plan): string[] {
  const out = new Set<string>();
  for (const s of p.segments) {
    if (s.kind === 'steps') for (const st of s.steps) out.add(st.frame);
    else for (const y of s.yaws) for (const ph of PHASES) out.add(flightKey(y, ph));
  }
  return [...out];
}
