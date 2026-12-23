import type { Reaction } from '../../domain/placement';
import { plantedLegs } from './impatience/legs';
import { clamp, D2R, easeInOut, easeOut, lerp, type Point } from './math';
import type { LegPose, Pose } from './rig';
import { RIG, type RigData } from './rigData';

/** What the timeline knows at one moment. Times are in ms; the `since` values are -1 until they start. */
export interface Moment {
  t: number;
  phase: 'ready' | 'draw' | 'hold' | 'flight' | 'react';
  reaction: Reaction;
  /** 0 at rest, 1 at full draw. */
  draw: number;
  wobble: number;
  aim: number;
  nock: Point;
  hit: Point;
  sinceRelease: number;
  sinceImpact: number;
  reduced: boolean;
}

/*
 * Anatomy. Bully stands three-quarters on, facing the target, so his right arm is the near one and draws the string,
 * and his left arm is the far one and holds the bow. Everything below is in character space at normal size (the
 * rig's local units), and goes through `at` to reach the stage, so the same poses work at any character scale and
 * wherever the scene puts him.
 */
const NEAR: Point = { x: RIG.markers.shoulderDraw?.[0] ?? 42, y: RIG.markers.shoulderDraw?.[1] ?? 135 };
const FAR: Point = { x: RIG.markers.shoulderBow?.[0] ?? 98, y: RIG.markers.shoulderBow?.[1] ?? 134 };
const ARM = RIG.bones.upper + RIG.bones.fore;
/** The shoulders and arm length the poses are built around, for checks. */
export const ANATOMY = { near: NEAR, far: FAR, arm: ARM };

/** Full draw: the bow arm reaches this far toward the target, a little above the arrow line, with a soft elbow. */
const EXTENDED = ARM - 2.5;
const ARM_LIFT = -8 * D2R;
/** At the start of the draw the bow is held close, so the drawing hand can reach the string. */
const CLOSE = 21;
/**
 * Before the draw the bow is held low, the arrow pointing at the ground ahead, the way archers nock and set up; it rises
 * to the aim as it goes out. Low and close keeps the bow's top limb clear of his muzzle.
 */
const LOW = 30;
/** The drawing hand sits this far behind the nock, so its hooked fingers are on the string. */
const FINGERS = 9;

const polar = (from: Point, r: number, a: number): Point => ({
  x: from.x + r * Math.cos(a),
  y: from.y + r * Math.sin(a),
});
const mix = (a: Point, b: Point, u: number): Point => ({ x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u) });

interface Hold {
  /** The near (drawing) paw, and which way its elbow bends. */
  hand: Point;
  bend: number;
  paw: string;
  /** Turns the paw toward this stage angle instead of along the forearm: [how far 0..1, degrees]. */
  wrist?: [number, number];
  /** The bow, held at its riser by the far paw. */
  bow: Point;
  bowRot: number;
}

/**
 * Bow lowered at his far side from a loose arm, held out from the hip so its whole curve still reads past his body, the
 * top tipped a little away from his head.
 */
const BOW_DOWN = { bow: { x: 131, y: 173 }, bowRot: 6 };

/** When each reaction's arms start to move after the impact, and for how long (ms). Bigger feelings start sooner. */
const SETTLE: Record<Reaction, [number, number]> = {
  bull: [50, 300],
  inner: [70, 300],
  strong: [90, 340],
  outer: [100, 380],
  edge: [120, 460],
  miss: [90, 420],
};

/**
 * When the drawing arm goes back under his head in each reaction, in ms after the impact: a short fade at a moment the
 * arm is clear of his head, so nothing visibly changes. In the facepalm the arm never clears it (the hand travels up
 * across his face), so the fade is longer and comes as the hand rises.
 */
const NEAR_BACK: Record<Reaction, [number, number]> = {
  bull: [150, 175],
  inner: [215, 240],
  strong: [245, 270],
  outer: [265, 290],
  edge: [305, 330],
  miss: [170, 320],
};

/** Each reaction's arms, once it has played out. */
const HOLDS: Record<Reaction, Hold> = {
  // free fist up and out behind his head, clear of the face; bow kept low and outward
  bull: { hand: { x: 17, y: 88 }, bend: -1, paw: 'grip', bow: { x: 139, y: 166 }, bowRot: -6 },
  // a fist pump down at the belt
  inner: { hand: { x: 60, y: 166 }, bend: 1, paw: 'grip', ...BOW_DOWN },
  // hand resting on the belt, pleased
  strong: { hand: { x: 63, y: 174 }, bend: 1, paw: 'relaxed', ...BOW_DOWN },
  // arm relaxed at his side
  outer: { hand: { x: 52, y: 187 }, bend: 1, paw: 'relaxed', ...BOW_DOWN },
  // limp arm, bow sagging further out
  edge: { hand: { x: 47, y: 189 }, bend: 1, paw: 'relaxed', bow: { x: 127, y: 181 }, bowRot: 1 },
  // palm over the eyes: the elbow comes up under the chin, only the hand and the end of the forearm cross the face
  miss: { hand: { x: 74, y: 99 }, bend: 1, paw: 'flat', wrist: [1, -62], bow: { x: 128, y: 179 }, bowRot: 2 },
};

interface Acting {
  eye: string;
  brow: string;
  mouth: string;
  hop: number;
  head: number;
  tail: number;
  sweat: number;
  drop: number;
  lean: number;
  extras: Pose['face']['extras'];
}

const REST: Acting = {
  eye: 'open',
  brow: 'none',
  mouth: 'flat',
  hop: 0,
  head: 0,
  tail: 0,
  sweat: 0,
  drop: 0,
  lean: 0,
  extras: {},
};

const FEET_STAGE = { x: RIG.origin[0] + 70, y: RIG.origin[1] + 248 };
const NO_WRIST = { lock: 0, angle: 0 };
/** Shoulders on their calibrated markers: every pose but the impatient shoulder roll. */
const SQUARE = { bow: { x: 0, y: 0 }, draw: { x: 0, y: 0 } };

/** Maps the timeline onto poses for a character drawn `k` times its normal size. */
export function createPoser(_m: RigData, k: number) {
  const [ox, oy] = RIG.origin;
  /** A point in character space, at normal size, on the stage at this size. */
  const at = (p: Point): Point => ({
    x: FEET_STAGE.x + k * (p.x + ox - FEET_STAGE.x),
    y: FEET_STAGE.y + k * (p.y + oy - FEET_STAGE.y),
  });
  const back = (p: Point): Point => ({
    x: (p.x - FEET_STAGE.x) / k + FEET_STAGE.x - ox,
    y: (p.y - FEET_STAGE.y) / k + FEET_STAGE.y - oy,
  });
  const { nockRest, drawPx } = RIG.bow;

  /** Where the bow hand holds the riser, on the stage: close at the start of the draw, out at full draw. */
  function gripAt(aim: number, draw = 1): Point {
    const d = clamp(draw);
    const out = 1 - (1 - d) ** 2; // the push is quick at first, so the bow clears his face early
    return at(polar(FAR, lerp(CLOSE, EXTENDED, out), aim + ARM_LIFT + LOW * D2R * (1 - d) ** 1.5));
  }
  /** The bow's rotation in the stage for a draw: low before, on the aim at full draw. */
  const bowRotAt = (aimDeg: number, draw: number) => aimDeg + LOW * (1 - clamp(draw)) ** 1.5;
  const grip = gripAt(0);

  /** The drawing hand on the string, for a bow posed at `bow` (stage) with rotation `rot` and draw `d`. */
  const onString = (bow: Point, rot: number, d: number): Point => {
    const nx = (nockRest - drawPx * d - FINGERS) * k;
    return { x: bow.x + nx * Math.cos(rot * D2R), y: bow.y + nx * Math.sin(rot * D2R) };
  };

  function react(c: Moment): Acting {
    const s = c.sinceImpact;
    const first = s < 130; // a wide-eyed beat before the real reaction
    const fade = (from: number, full: number, out?: number) =>
      clamp((s - from) / (full - from)) * (out === undefined ? 1 : 1 - clamp((s - out) / 350));
    const bounce = (height: number, speed: number, decay: number) => {
      const j = Math.max(0, s - 100);
      return height * Math.abs(Math.sin(j / speed)) * Math.exp(-j / decay);
    };
    const beat = (eye: string, mouth: string, brow = 'none') =>
      first ? { eye: 'wide', brow: 'none', mouth: 'o' } : { eye, brow, mouth };
    const r = settle(c);
    switch (c.reaction) {
      case 'bull':
        return {
          ...REST,
          ...beat('happy', 'cheer'),
          hop: bounce(22, 170, 900),
          tail: 18 * Math.sin(s / 70),
          head: -5 * r,
          extras: {
            burst: { o: fade(120, 260, 1500) },
            sparkle: { o: fade(220, 360, 1500) * (0.65 + 0.35 * Math.sin(s / 90)) },
          },
        };
      case 'inner':
        return {
          ...REST,
          ...beat('bright', 'grin'),
          hop: bounce(8, 150, 500),
          tail: 10 * Math.sin(s / 90),
          head: -2 * r,
          extras: { sparkle: { o: fade(260, 400, 1300) * (0.7 + 0.3 * Math.sin(s / 100)) } },
        };
      case 'strong':
        return {
          ...REST,
          ...beat('bright', 'smile'),
          hop: 4 * Math.abs(Math.sin(Math.max(0, s - 100) / 140)) * Math.exp(-s / 700),
          tail: 6 * Math.sin(s / 110),
        };
      case 'outer':
        return { ...REST, ...beat('open', 'smirk'), head: 3 * r };
      case 'edge':
        return {
          ...REST,
          ...beat('sad', 'frown', 'sad'),
          head: 10 * r,
          drop: 3.5 * r,
          tail: -10 * r,
          lean: 1.5 * r,
          sweat: clamp((s - 320) / 260),
        };
      case 'miss':
        return {
          ...REST,
          ...beat('squeeze', 'wobble', 'sad'),
          head: 7 * r,
          drop: 2.5 * r,
          tail: -14 * r,
          sweat: clamp((s - 250) / 200),
          extras: {
            tear: { o: fade(520, 760), dy: 5 * fade(520, 1400) },
            stars: { o: fade(380, 560), r: 9 * Math.sin(s / 170) },
          },
        };
    }
  }

  /** How far the arms have moved into the reaction, 0 to 1. Bigger feelings start sooner. */
  function settle(c: Moment): number {
    const [delay, time] = SETTLE[c.reaction];
    return easeInOut(clamp((c.sinceImpact - delay) / time));
  }

  function act(c: Moment): { a: Acting; look: Point } {
    const low = c.hit.y > 150;
    if (c.phase === 'react') return { a: react(c), look: { x: c.reaction === 'bull' ? 0 : 1, y: 0 } };
    if (c.phase === 'ready') {
      return { a: { ...REST, mouth: 'press', head: -2 * easeOut(clamp(c.t / 180)) }, look: { x: 0.8, y: 0 } };
    }
    const aiming = { ...REST, eye: 'focus', mouth: 'press' };
    if (c.phase === 'flight') return { a: { ...aiming, lean: 1.5 }, look: { x: 1.8, y: low ? 1.2 : -1.2 } };
    const tremble = c.phase === 'hold' && !c.reduced ? 0.5 * Math.sin(c.t / 22) : 0;
    return { a: { ...aiming, head: -2, drop: tremble }, look: { x: 1.4, y: low ? 0.8 : -0.8 } };
  }

  function pose(c: Moment): Pose {
    const { a, look } = act(c);
    const aimDeg = c.aim / D2R;
    const loosed = c.phase === 'flight' || c.phase === 'react';
    const body = { x: a.lean * k, y: k * (a.drop - a.hop) };
    const carry = (p: Point): Point => ({ x: p.x + body.x, y: p.y + body.y });

    // ---- the shot: bow out in front, drawing hand on the string
    const d = loosed ? 1 : c.draw;
    let bowAt = gripAt(c.aim, d);
    let rot = bowRotAt(aimDeg, d);
    if (loosed && !c.reduced) {
      // the kick comes on over a few frames and dies away, so the bow never jumps
      const recoil = clamp(c.sinceRelease / 40) * Math.exp(-c.sinceRelease / 140) * 7 * k;
      bowAt = { x: bowAt.x - recoil * Math.cos(c.aim), y: bowAt.y - recoil * Math.sin(c.aim) };
      rot -= clamp(c.sinceRelease / 40) * 6 * Math.exp(-c.sinceRelease / 130);
    }
    let hand = onString(bowAt, rot, d);
    let paw = 'hook';
    let wrist = { lock: 1, angle: rot };
    if (loosed) {
      // follow-through: the fingers open and the hand springs back past the jaw, dropping to the collar, off his face
      const f = easeOut(clamp(c.sinceRelease / 160));
      const anchor = onString(gripAt(c.aim, 1), aimDeg, 1);
      hand = { x: anchor.x - 30 * k * f, y: anchor.y + 12 * k * f * f };
      paw = c.sinceRelease > 30 ? 'open' : 'hook';
      wrist = { lock: 1 - f, angle: aimDeg };
    }
    let bend = { draw: -1, bow: 1 };
    let bowFront = 1;
    let nearFront = 1;

    // ---- the reaction: arms ease from the follow-through into the reaction's hold
    if (c.phase === 'react') {
      const h = HOLDS[c.reaction];
      const r = settle(c);
      const goal = at(h.hand);
      hand = mix(hand, carry(goal), r);
      bowAt = mix(bowAt, carry(at(h.bow)), r);
      rot = lerp(rot, h.bowRot, r);
      bend = { draw: lerp(-1, h.bend, r), bow: 1 };
      if (r > 0.45) paw = h.paw;
      wrist = h.wrist
        ? { lock: r * h.wrist[0], angle: h.wrist[1] }
        : { lock: wrist.lock * (1 - r), angle: wrist.angle };
      bowFront = 0; // the bow is out in front of him at the moment of impact, clear of the body, so it can move behind
      const [from, to] = NEAR_BACK[c.reaction];
      nearFront = 1 - clamp((c.sinceImpact - from) / (to - from));
    }

    const breathing = !c.reduced && (c.phase === 'ready' || c.phase === 'react') ? 0.7 * Math.sin(c.t / 320) : 0;
    const ear = { sad: 14, happy: -10, wide: -12 }[a.eye] ?? 0;
    return {
      headView: 'base' as const,
      body: { x: body.x, y: body.y + k * breathing },
      rot: {
        head: a.head + aimDeg * (c.phase === 'react' ? 0 : 0.5),
        ear: c.reduced ? 0 : ear,
        feather: c.reduced ? 0 : 3.5 * Math.sin(c.t / 210) - (c.phase === 'flight' ? 6 : 0),
        tail: c.reduced ? 0 : a.tail + 3 * Math.sin(c.t / 400),
      },
      face: {
        eye: a.eye,
        brow: a.brow,
        mouth: a.mouth,
        look,
        extras: { sweat_drop: { o: a.sweat, dy: a.sweat * 14 }, ...a.extras },
      },
      bow: { ...bowAt, rot, draw: c.phase === 'react' ? 0 : d, wob: c.phase === 'react' ? 0 : c.wobble },
      hand: { bow: bowAt, draw: hand },
      paw: { bow: 'grip', draw: paw },
      bend,
      wrist: { bow: NO_WRIST, draw: wrist },
      bowFront,
      nearFront,
      shadow: { rx: k * (42 - a.hop * 0.5), o: clamp(1 - a.hop / 60) },
      shoulder: SQUARE,
      legs: null,
    };
  }

  /**
   * Out of time with no answer, once his arrow has gone out of the top of the picture. He lowers the bow and gapes
   * after it, and when it lands beside him he goes from there into the ordinary miss. `sinceGone` is ms since the
   * arrow left; `c.sinceImpact` is still -1 until it is back.
   */
  function lostArrow(c: Moment, sinceGone: number): Pose {
    const waiting = pose({ ...c, phase: 'react', reaction: 'outer', sinceImpact: sinceGone });
    const up = easeInOut(clamp(sinceGone / 300));
    const watch: Pose = {
      ...waiting,
      rot: { ...waiting.rot, head: lerp((c.aim / D2R) * 0.5, -13, up) },
      face: { ...waiting.face, eye: 'wide', brow: 'none', mouth: 'o', look: { x: 1.2, y: -1.6 } },
    };
    if (c.sinceImpact < 0) return watch;
    // The miss is taken from after its arms have settled: they start here from his sides, not from the bow.
    const miss = pose({ ...c, sinceImpact: c.sinceImpact + SETTLE.miss[0] + SETTLE.miss[1] });
    const shown = clamp((c.sinceImpact - 260) / 300);
    const extras = Object.fromEntries(
      Object.entries(miss.face.extras).map(([name, e]) => [name, { ...e, o: e.o * shown }]),
    );
    const goal = { ...miss, face: { ...miss.face, extras } };
    return blend(watch, goal, easeInOut(clamp((c.sinceImpact - 120) / 420)));
  }

  /** Bully between shots: bow at his side with an arrow resting on the string, free arm loose, breathing and looking about. */
  function idle(t: number, reduced: boolean): Pose {
    const c = reduced ? 0 : t % IDLE_LOOP;
    const wave = (period: number) => (reduced ? 0 : Math.sin((t / period) * 2 * Math.PI));
    /** 1 between two times in the loop, eased at both ends. */
    const during = (from: number, to: number) =>
      reduced ? 0 : easeInOut(clamp((c - from) / 320)) * (1 - easeInOut(clamp((c - to) / 320)));
    const target = during(2600, 4300); // sizes up the target
    const reading = during(5600, 7300); // looks down at the question
    const ready = during(8500, 9700); // lifts the bow and tests it
    const breath = wave(3400);
    const lean = 2 * wave(IDLE_LOOP / 2);
    const body = { x: lean * k, y: -1.3 * k * breath };
    const carry = (p: Point): Point => ({ x: p.x + body.x, y: p.y + body.y });
    const bow = carry(at({ x: 146 + 3 * ready, y: 151 - 1.2 * breath - 9 * ready }));
    const rot = 14 - 8 * ready + 1.2 * breath;
    const hand = carry(at({ x: 50 + 1.5 * breath + 3 * target, y: 187 - 0.8 * breath }));
    const blink = !reduced && BLINKS.some((b) => c >= b && c < b + 130);
    const flick = c > 6500 && c < 6900 ? Math.sin(((c - 6500) / 400) * 4 * Math.PI) : 0;
    return {
      headView: 'base' as const,
      body,
      rot: {
        head: 1 + breath - 6 * target + 9 * reading - 3 * ready,
        ear: 8 * flick,
        feather: 3.5 * wave(2100),
        tail: 7 * wave(2600) + 3 * wave(1100),
      },
      face: {
        eye: blink ? 'blink' : 'open',
        brow: 'none',
        mouth: ready > 0.5 ? 'smirk' : 'smile',
        look: { x: 1.8 * (target + ready) + 0.6 * reading, y: 1.8 * reading - 0.7 * target },
        extras: {},
      },
      bow: { ...bow, rot, draw: 0, wob: 0 },
      hand: { bow, draw: hand },
      paw: { bow: 'grip', draw: 'relaxed' },
      bend: { draw: 1, bow: 1 },
      wrist: { bow: NO_WRIST, draw: NO_WRIST },
      bowFront: 0,
      nearFront: 0,
      shadow: { rx: 42 * k, o: 1 },
      shoulder: SQUARE,
      legs: null,
    };
  }

  return { grip, gripAt, pose, lostArrow, idle, at, back };
}

/** Each reaction's held arm positions, for checks. */
export function holds(): Readonly<Record<Reaction, Readonly<Hold>>> {
  return HOLDS;
}

/** One round of looking about, and when he blinks in it. */
const IDLE_LOOP = 11000;
const BLINKS = [900, 2500, 5450, 7400, 7650, 9900];

/** Between two poses. Anything that cannot be mixed (faces, paws) changes over early, while the eye follows the movement. */
/**
 * Eases one pose's legs into another's. A pose with no legs means the ordinary planted pair, so a
 * scrape interrupted part way is walked back to standing instead of being dropped where it was.
 *
 * Past the very end of the blend it gives back `null` again, which is what lets the two planted
 * sprites take over from the six cut pieces once there is nothing left to see in the difference.
 */
function blendLegs(
  a: Pose['legs'],
  b: Pose['legs'],
  u: number,
  pt: (p: Point, q: Point) => Point,
  n: (x: number, y: number) => number,
): Pose['legs'] {
  if (!a && !b) return null;
  if (u >= 0.985) return b;
  if (u <= 0.015) return a;
  const rest = plantedLegs();
  const from = a ?? rest;
  const to = b ?? rest;
  const one = (p: LegPose, q: LegPose): LegPose => ({ ankle: pt(p.ankle, q.ankle), pitch: n(p.pitch, q.pitch) });
  return { near: one(from.near, to.near), far: one(from.far, to.far) };
}

export function blend(a: Pose, b: Pose, u: number): Pose {
  if (u >= 1) return b;
  const n = (x: number, y: number) => lerp(x, y, u);
  const pt = (p: Point, q: Point): Point => ({ x: n(p.x, q.x), y: n(p.y, q.y) });
  const near = u < 0.35 ? a : b;
  const w = (p: { lock: number; angle: number }, q: { lock: number; angle: number }) => ({
    lock: n(p.lock, q.lock),
    angle: p.lock > 0 && q.lock > 0 ? n(p.angle, q.angle) : q.lock > 0 ? q.angle : p.angle,
  });
  return {
    // A head is one head or the other, and it follows the pose being blended TO, never the one
    // being left. Only the glance ever leaves `base`, so carrying the old view across a blend
    // would hold a turned head on screen through the start of a shot -- the one stale frame the
    // gesture must never leave behind.
    headView: b.headView,
    body: pt(a.body, b.body),
    rot: {
      head: n(a.rot.head, b.rot.head),
      ear: n(a.rot.ear, b.rot.ear),
      feather: n(a.rot.feather, b.rot.feather),
      tail: n(a.rot.tail, b.rot.tail),
    },
    face: { ...near.face, look: pt(a.face.look, b.face.look) },
    bow: { ...pt(a.bow, b.bow), rot: n(a.bow.rot, b.bow.rot), draw: n(a.bow.draw, b.bow.draw), wob: b.bow.wob },
    hand: { bow: pt(a.hand.bow, b.hand.bow), draw: pt(a.hand.draw, b.hand.draw) },
    paw: near.paw,
    bend: { bow: n(a.bend.bow, b.bend.bow), draw: n(a.bend.draw, b.bend.draw) },
    wrist: { bow: w(a.wrist.bow, b.wrist.bow), draw: w(a.wrist.draw, b.wrist.draw) },
    // the bow changes depth at the start of a move, while it is still where nothing overlaps it
    bowFront: u < 0.2 ? a.bowFront : b.bowFront,
    nearFront: n(a.nearFront, b.nearFront),
    shadow: { rx: n(a.shadow.rx, b.shadow.rx), o: n(a.shadow.o, b.shadow.o) },
    shoulder: { bow: pt(a.shoulder.bow, b.shoulder.bow), draw: pt(a.shoulder.draw, b.shoulder.draw) },
    // A bent leg does not snap back. Blending toward the planted pair rather than dropping it is
    // what keeps a hoof from jumping home in one frame when a guess is locked in mid-scrape: the
    // shot's own opening blend carries the leg down with everything else.
    legs: blendLegs(a.legs, b.legs, u, pt, n),
  };
}

/** Keeps a finished reaction alive while the player reads: the same pose, with breath and the odd blink. */
export function linger(p: Pose, t: number): Pose {
  const c = t % IDLE_LOOP;
  const canBlink = p.face.eye === 'open' || p.face.eye === 'bright' || p.face.eye === 'sad';
  return {
    ...p,
    body: { x: p.body.x, y: p.body.y - 0.7 * Math.sin(t / 540) },
    rot: { ...p.rot, feather: p.rot.feather + 2.5 * Math.sin(t / 340), tail: p.rot.tail + 4 * Math.sin(t / 430) },
    face: canBlink && BLINKS.some((b) => c >= b && c < b + 130) ? { ...p.face, eye: 'blink' } : p.face,
  };
}
