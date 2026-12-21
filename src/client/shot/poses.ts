import type { Reaction } from '../../domain/placement';
import { clamp, D2R, easeOut, lerp, type Point } from './math';
import type { Pose } from './rig';
import type { RigData } from './rigData';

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

interface Acting {
  eye: string;
  brow: string;
  mouth: string;
  paw: string;
  hop: number;
  head: number;
  tail: number;
  sweat: number;
  drop: number;
  lean: number;
  bow: Point | null;
  bowRot: number;
  hand: Point | null;
  extras: Pose['face']['extras'];
}

const REST: Acting = {
  eye: 'open',
  brow: 'none',
  mouth: 'flat',
  paw: 'relaxed',
  hop: 0,
  head: 0,
  tail: 0,
  sweat: 0,
  drop: 0,
  lean: 0,
  bow: null,
  bowRot: 0,
  hand: null,
  extras: {},
};

/** Where the bow hand sits while aiming, for the character at its normal size. */
const GRIP = { x: 154, y: 160 };
const FEET_STAGE = { x: 100, y: 298 };

/** Maps the timeline onto poses for a character drawn `k` times its normal size. */
export function createPoser(m: RigData, k: number) {
  /** A point authored for the normal size, in the current layout. */
  const at = (x: number, y: number): Point => ({
    x: FEET_STAGE.x + k * (x - FEET_STAGE.x),
    y: FEET_STAGE.y + k * (y - FEET_STAGE.y),
  });
  const grip = at(GRIP.x, GRIP.y);

  function react(c: Moment): Acting {
    const s = c.sinceImpact;
    const first = s < 130; // a wide-eyed beat before the real reaction
    const to = (from: Point, x: number, y: number, r: number): Point => {
      const p = at(x, y);
      return { x: lerp(from.x, p.x, r), y: lerp(from.y, p.y, r) };
    };
    const fade = (from: number, full: number, out?: number) =>
      clamp((s - from) / (full - from)) * (out === undefined ? 1 : 1 - clamp((s - out) / 350));
    const bounce = (height: number, speed: number, decay: number) => {
      const j = Math.max(0, s - 100);
      return height * Math.abs(Math.sin(j / speed)) * Math.exp(-j / decay);
    };
    /** Bow and drawing hand travel from the shot to these reaction points. */
    const move = (delay: number, time: number, bow: [number, number], rot: number, hand: [number, number]) => {
      const r = easeOut(clamp((s - delay) / time));
      return {
        r,
        bow: to(grip, bow[0], bow[1], r),
        bowRot: lerp(c.aim / D2R, rot, r),
        hand: to(c.nock, hand[0], hand[1], r),
      };
    };
    const beat = (eye: string, mouth: string, brow = 'none') =>
      first ? { eye: 'wide', brow: 'none', mouth: 'o' } : { eye, brow, mouth };

    let a: Acting;
    switch (c.reaction) {
      case 'bull': {
        const { r, ...arms } = move(60, 240, [150, 100], -62, [94, 96]);
        a = {
          ...REST,
          ...beat('happy', 'cheer'),
          ...arms,
          paw: 'open',
          hop: bounce(22, 170, 900),
          tail: 18 * Math.sin(s / 70),
          head: -5 * r,
          extras: {
            burst: { o: fade(120, 260, 1500) },
            sparkle: { o: fade(220, 360, 1500) * (0.65 + 0.35 * Math.sin(s / 90)) },
          },
        };
        break;
      }
      case 'inner': {
        const { r: _, ...arms } = move(80, 260, [146, 132], -35, [90, 188]);
        a = {
          ...REST,
          ...beat('open', 'grin'),
          ...arms,
          hop: bounce(8, 150, 500),
          tail: 10 * Math.sin(s / 90),
          extras: { sparkle: { o: fade(260, 400, 1300) * (0.7 + 0.3 * Math.sin(s / 100)) } },
        };
        break;
      }
      case 'strong': {
        const { r: _, ...arms } = move(100, 300, [146, 158], -10, [92, 196]);
        a = {
          ...REST,
          ...beat('open', 'smile'),
          ...arms,
          hop: 4 * Math.abs(Math.sin(Math.max(0, s - 100) / 140)) * Math.exp(-s / 700),
          tail: 6 * Math.sin(s / 110),
        };
        break;
      }
      case 'outer': {
        const { r, ...arms } = move(100, 360, [142, 188], 18, [94, 202]);
        a = { ...REST, ...beat('open', 'smirk'), ...arms, head: 3 * r };
        break;
      }
      case 'edge': {
        const { r, ...arms } = move(120, 420, [136, 222], 62, [96, 206]);
        a = {
          ...REST,
          ...beat('sad', 'frown', 'sad'),
          ...arms,
          head: 9 * r,
          drop: 3 * r,
          tail: -10 * r,
          lean: 2 * r,
          sweat: clamp((s - 320) / 260),
        };
        break;
      }
      case 'miss': {
        const { r, ...arms } = move(90, 300, [138, 226], 70, [100, 142]);
        a = {
          ...REST,
          ...beat('squeeze', 'wobble', 'sad'),
          ...arms,
          paw: 'flat',
          head: -7 * r,
          drop: 2 * r,
          tail: -14 * r,
          sweat: clamp((s - 250) / 200),
          extras: {
            tear: { o: fade(520, 760), dy: 5 * fade(520, 1400) },
            stars: { o: fade(380, 560), r: 9 * Math.sin(s / 170) },
          },
        };
        break;
      }
    }

    // the approved art moves some hand targets so the bow never covers the face
    const p = m.poses[c.reaction];
    if (p) {
      const r = easeOut(clamp((s - 80) / 280));
      if (p.bow) a.bow = to(grip, p.bow[0], p.bow[1], r);
      if (p.bowRot !== undefined) a.bowRot = lerp(c.aim / D2R, p.bowRot, r);
      if (p.draw) a.hand = to(c.nock, p.draw[0], p.draw[1], r);
      if (p.eye && !first) a.eye = p.eye;
    }
    return a;
  }

  function act(c: Moment): { a: Acting; look: Point } {
    const low = c.hit.y > 150;
    if (c.phase === 'react') return { a: react(c), look: { x: c.reaction === 'bull' ? 0 : 1, y: 0 } };
    if (c.phase === 'ready') {
      return { a: { ...REST, mouth: 'press', head: -2 * easeOut(clamp(c.t / 180)) }, look: { x: 0, y: 0 } };
    }
    const aiming = { ...REST, eye: 'focus', mouth: 'press' };
    if (c.phase === 'flight') return { a: { ...aiming, lean: 1.5 }, look: { x: 1.8, y: low ? 1.2 : -1.2 } };
    const tremble = c.phase === 'hold' && !c.reduced ? 0.5 * Math.sin(c.t / 22) : 0;
    return { a: { ...aiming, head: -2, drop: tremble }, look: { x: 1.4, y: low ? 0.8 : -0.8 } };
  }

  function pose(c: Moment): Pose {
    const { a, look } = act(c);
    const cos = Math.cos(c.aim);
    const sin = Math.sin(c.aim);
    const loosed = c.phase === 'flight' || c.phase === 'react';

    // drawing hand: on the string, then the follow-through, then the reaction
    let hand = c.nock;
    if (loosed) {
      const rc = easeOut(clamp(c.sinceRelease / 110));
      const back = { x: grip.x - 50 * k * cos - 18 * k * rc, y: grip.y - 50 * k * sin + 4 * k * rc };
      const bl = c.phase === 'react' && a.hand ? easeOut(clamp(c.sinceImpact / 380)) : 0;
      hand = a.hand ? { x: lerp(back.x, a.hand.x, bl), y: lerp(back.y, a.hand.y, bl) } : back;
    }
    // bow: recoils on release, then follows the reaction
    let at: Point = grip;
    let rot = c.aim / D2R;
    if (a.bow) {
      at = a.bow;
      rot = a.bowRot;
    } else if (loosed) {
      const recoil = Math.exp(-c.sinceRelease / 140) * 6 * k;
      at = { x: grip.x - recoil * cos, y: grip.y - recoil * sin };
      if (!c.reduced) rot -= 5 * Math.exp(-c.sinceRelease / 130);
    }
    const breathing = !c.reduced && (c.phase === 'ready' || c.phase === 'react') ? 0.7 * Math.sin(c.t / 320) : 0;
    const ear = { sad: 14, happy: -10, wide: -12 }[a.eye] ?? 0;
    const bowAt = { x: at.x + a.lean * k, y: at.y };
    return {
      body: { x: a.lean * k, y: k * (a.drop - a.hop + breathing) },
      rot: {
        head: a.head + (c.aim / D2R) * 0.5,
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
      bow: {
        ...bowAt,
        rot,
        draw: c.phase === 'react' ? 0 : c.draw,
        wob: c.phase === 'react' ? 0 : c.wobble,
      },
      hand: { bow: bowAt, draw: hand },
      paw: { bow: 'grip', draw: c.phase === 'react' ? a.paw : 'hook' },
      shadow: { rx: k * (42 - a.hop * 0.5), o: clamp(1 - a.hop / 60) },
    };
  }

  return { grip, pose };
}
