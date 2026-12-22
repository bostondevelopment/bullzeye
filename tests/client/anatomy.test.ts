import { describe, expect, it } from 'vitest';
import { ik } from '../../src/client/shot/math';
import { ANATOMY, blend, createPoser, holds, type Moment } from '../../src/client/shot/poses';
import type { Pose } from '../../src/client/shot/rig';
import { RIG } from '../../src/client/shot/rigData';
import type { Reaction } from '../../src/domain/placement';

const REACTIONS: Reaction[] = ['bull', 'inner', 'strong', 'outer', 'edge', 'miss'];
const [OX, OY] = RIG.origin;
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const stage = (p: { x: number; y: number }) => ({ x: p.x + OX, y: p.y + OY });

/** The shot as the scene runs it, sampled every 10 ms: ready, draw, hold, flight, reaction. */
function shot(reaction: Reaction, k = 1): Pose[] {
  const poser = createPoser(RIG, k);
  const aim = 0.04;
  const out: Pose[] = [];
  for (let t = 0; t <= 2800; t += 10) {
    const draw = t < 240 ? 0 : t < 720 ? Math.min(1, (t - 240) / 480) : 1;
    const phase: Moment['phase'] =
      t < 240 ? 'ready' : t < 720 ? 'draw' : t < 840 ? 'hold' : t < 1180 ? 'flight' : 'react';
    const c: Moment = {
      t,
      phase,
      reaction,
      draw,
      wobble: 0,
      aim,
      nock: { x: 0, y: 0 },
      hit: { x: 292, y: 150 },
      sinceRelease: t >= 840 ? t - 840 : -1,
      sinceImpact: t >= 1180 ? t - 1180 : -1,
      reduced: false,
    };
    const p = poser.pose(c);
    out.push(t < 240 ? blend(poser.idle(0, false), p, t / 240) : p);
  }
  return out;
}

describe('IK', () => {
  it('keeps both bones whole at the two exact bends, and the elbow moves smoothly between them', () => {
    const a = { x: 0, y: 0 };
    const b = { x: 40, y: 10 };
    for (const bend of [1, -1]) {
      const s = ik(a, b, 28, 28, bend);
      expect(dist(a, s.elbow)).toBeCloseTo(28, 6);
      expect(dist(s.elbow, s.hand)).toBeCloseTo(28, 6);
    }
    let last = ik(a, b, 28, 28, -1).elbow;
    for (let bend = -1; bend <= 1.0001; bend += 0.05) {
      const e = ik(a, b, 28, 28, bend).elbow;
      expect(dist(e, last)).toBeLessThan(1.2);
      expect(dist(a, e)).toBeLessThanOrEqual(28 + 1e-6);
      last = e;
    }
  });

  it('bends clockwise for 1, so an arm reaching forward drops its elbow', () => {
    expect(ik({ x: 0, y: 0 }, { x: 40, y: 0 }, 28, 28, 1).elbow.y).toBeGreaterThan(0);
  });
});

describe('anatomy through every shot', () => {
  it.each(REACTIONS)('%s: both hands stay within reach of their shoulders, so no arm comes apart', (reaction) => {
    const reach = ANATOMY.arm * 1.15;
    for (const p of shot(reaction)) {
      expect(dist(stage(ANATOMY.near), { x: p.hand.draw.x - p.body.x, y: p.hand.draw.y - p.body.y })).toBeLessThan(
        reach,
      );
      expect(dist(stage(ANATOMY.far), { x: p.hand.bow.x - p.body.x, y: p.hand.bow.y - p.body.y })).toBeLessThan(reach);
    }
  });

  it.each(REACTIONS)('%s: the bow never leaves the far hand and never jumps', (reaction) => {
    let last: Pose | undefined;
    for (const p of shot(reaction)) {
      expect(p.paw.bow).toBe('grip');
      expect(p.hand.bow).toEqual({ x: p.bow.x, y: p.bow.y });
      if (last) {
        expect(dist(p.bow, last.bow)).toBeLessThan(6);
        expect(Math.abs(p.bow.rot - last.bow.rot)).toBeLessThan(6);
      }
      last = p;
    }
  });

  it.each(REACTIONS)('%s: the elbows change side smoothly, never flipping', (reaction) => {
    let last: Pose | undefined;
    for (const p of shot(reaction)) {
      if (last) {
        expect(Math.abs(p.bend.draw - last.bend.draw)).toBeLessThan(0.25);
        expect(Math.abs(p.bend.bow - last.bend.bow)).toBeLessThan(0.25);
      }
      last = p;
    }
  });

  it('holds the drawing hand on the string from the start of the draw to the release', () => {
    const { nockRest, drawPx } = RIG.bow;
    for (const p of shot('strong').slice(24, 84)) {
      const a = (p.bow.rot * Math.PI) / 180;
      const nock = {
        x: p.bow.x + (nockRest - drawPx * p.bow.draw) * Math.cos(a),
        y: p.bow.y + (nockRest - drawPx * p.bow.draw) * Math.sin(a),
      };
      expect(dist(p.hand.draw, nock)).toBeLessThan(10);
    }
  });

  it('only changes the bow between front and back while it is out from his body', () => {
    for (const reaction of REACTIONS) {
      const poses = shot(reaction);
      for (let i = 1; i < poses.length; i++) {
        const [a, b] = [poses[i - 1] as Pose, poses[i] as Pose];
        if (a.bowFront !== b.bowFront) expect(b.bow.x - OX - b.body.x, reaction).toBeGreaterThan(118);
      }
    }
  });
});

describe('drawing arm depth', () => {
  it.each(REACTIONS)(
    '%s: over his head for the whole shot, back under it once settled, never in one jump',
    (reaction) => {
      const poses = shot(reaction);
      for (const p of poses.slice(24, 118)) expect(p.nearFront).toBe(1); // draw to impact
      expect(poses.at(-1)?.nearFront).toBe(0);
      for (let i = 1; i < poses.length; i++) {
        expect(Math.abs((poses[i] as Pose).nearFront - (poses[i - 1] as Pose).nearFront)).toBeLessThanOrEqual(0.5);
      }
    },
  );
});

describe('reaction holds', () => {
  const h = holds();
  it('keep the cheer fist off his face and the facepalm on it', () => {
    expect(h.bull.hand.x).toBeLessThan(40); // beside his head, not over the face (x 40..117)
    expect(h.miss.hand.x).toBeGreaterThan(60);
    expect(h.miss.hand.y).toBeLessThan(110);
  });
  it('hold the bow out at his far side, where it can be seen', () => {
    for (const r of REACTIONS) expect(h[r].bow.x, r).toBeGreaterThan(120);
  });
});
