import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import calibration from '../../src/client/shot/impatience.calibration.json';
import { blend, createPoser, type Moment } from '../../src/client/shot/poses';
import { RIG, scaleCharacter } from '../../src/client/shot/rigData';
import { BANDS, type Reaction, RIM } from '../../src/domain/placement';

const ART = join(process.cwd(), 'src/client/shot/art');
const REACTIONS: Reaction[] = ['bull', 'inner', 'strong', 'outer', 'edge', 'miss'];

const moment = (over: Partial<Moment>): Moment => ({
  t: 0,
  phase: 'ready',
  reaction: 'bull',
  draw: 0,
  wobble: 0,
  aim: 0,
  nock: { x: 140, y: 160 },
  hit: { x: 292, y: 150 },
  sinceRelease: -1,
  sinceImpact: -1,
  reduced: false,
  ...over,
});

describe('the lost arrow', () => {
  for (const k of [1, RIG.mobile.charScale]) {
    it(`never jumps an arm, his head or his bow between frames, at scale ${k}`, () => {
      const poser = createPoser(scaleCharacter(RIG, k), k);
      const aim = -Math.PI / 4;
      const land = 780; // ms from the arrow leaving the picture to it landing
      const at = (gone: number) =>
        poser.lostArrow(
          moment({
            t: 1200 + gone,
            phase: gone >= land ? 'react' : 'flight',
            reaction: 'miss',
            draw: 1,
            aim,
            sinceRelease: 360 + gone,
            sinceImpact: gone >= land ? gone - land : -1,
          }),
          gone,
        );
      const before = poser.pose(
        moment({ t: 1199, phase: 'flight', reaction: 'miss', draw: 1, aim, sinceRelease: 359 }),
      );
      let last = before;
      for (let gone = 0; gone <= land + 1100; gone += 8) {
        const p = at(gone);
        for (const [a, b] of [
          [last.hand.draw, p.hand.draw],
          [last.hand.bow, p.hand.bow],
        ] as const)
          expect(Math.hypot(a.x - b.x, a.y - b.y), `arm at ${gone} ms`).toBeLessThan(6);
        expect(Math.abs(p.rot.head - last.rot.head), `head at ${gone} ms`).toBeLessThan(3);
        expect(Math.abs(p.bow.rot - last.bow.rot), `bow at ${gone} ms`).toBeLessThan(5);
        last = p;
      }
      expect(last.paw.draw).toBe('flat');
      expect(last.face.eye).toBe('squeeze');
    });
  }
});

describe('rig data', () => {
  it('names only art that ships, and ships nothing else', () => {
    // Two sources, because the dust is not a rig part: it is thrown by the hoof and placed by the
    // emitter, so it is named in the impatience calibration instead. Both are checked here so a
    // sprite can still never ship without something pointing at it.
    const dust = Object.values(calibration.dust as Record<string, { file: string }>).map((d) => d.file);
    const used = new Set([...Object.values(RIG.parts).map((p) => p.file), ...dust]);
    for (const f of used) expect(existsSync(join(ART, f)), f).toBe(true);
    expect(readdirSync(ART).filter((f) => f.endsWith('.webp') && !used.has(f))).toEqual([]);
  });

  it('has the same rings as the placement rules', () => {
    expect(BANDS.map((b) => b.outer)).toEqual(RIG.board.ringEdges);
    expect(RIG.board.rimRadius / RIG.board.faceRadius).toBeCloseTo(RIM, 6);
  });
});

describe('poses', () => {
  it.each(REACTIONS)('%s uses only faces, hands and effects that exist, at finite positions', (reaction) => {
    for (const k of [1, RIG.mobile.charScale]) {
      const { pose } = createPoser(scaleCharacter(RIG, k), k);
      for (let s = 0; s <= 1200; s += 40) {
        const p = pose(moment({ phase: 'react', reaction, t: 1140 + s, sinceRelease: 340 + s, sinceImpact: s }));
        expect(RIG.parts, p.face.eye).toHaveProperty(`face_eye_${p.face.eye}`);
        expect(RIG.parts, p.face.mouth).toHaveProperty(`face_mouth_${p.face.mouth}`);
        expect(RIG.parts, p.paw.draw).toHaveProperty(`paw_${p.paw.draw}`);
        for (const e of Object.keys(p.face.extras)) expect(RIG.parts, e).toHaveProperty(`face_${e}`);
        for (const v of [p.body.x, p.body.y, p.bow.x, p.bow.y, p.bow.rot, p.hand.draw.x, p.hand.draw.y]) {
          expect(Number.isFinite(v)).toBe(true);
        }
      }
    }
  });

  it('a perfect shot gets the highest jump', () => {
    const { pose } = createPoser(RIG, 1);
    const top = (reaction: Reaction) => {
      let y = 0;
      for (let s = 0; s < 1100; s += 10) {
        y = Math.min(y, pose(moment({ phase: 'react', reaction, sinceRelease: s, sinceImpact: s, t: s })).body.y);
      }
      return y;
    };
    for (const r of REACTIONS.slice(1)) expect(top('bull')).toBeLessThan(top(r));
  });
});

describe('waiting', () => {
  const { idle, pose } = createPoser(RIG, 1);

  it('uses only art that exists, and loops without a jump', () => {
    let last = idle(0, false);
    for (let t = 30; t <= 24000; t += 30) {
      const p = idle(t, false);
      expect(RIG.parts, p.face.eye).toHaveProperty(`face_eye_${p.face.eye}`);
      expect(RIG.parts, p.face.mouth).toHaveProperty(`face_mouth_${p.face.mouth}`);
      expect(Math.hypot(p.bow.x - last.bow.x, p.bow.y - last.bow.y), `at ${t}`).toBeLessThan(4);
      expect(Math.abs(p.rot.head - last.rot.head), `at ${t}`).toBeLessThan(3);
      last = p;
    }
  });

  it('is still under reduced motion', () => {
    expect(idle(5000, true)).toEqual(idle(0, true));
  });

  it('blends from one pose to the other', () => {
    const a = idle(0, false);
    const b = pose(moment({}));
    expect(blend(a, b, 1)).toEqual(b);
    expect(blend(a, b, 0).bow).toEqual({ ...a.bow, wob: b.bow.wob });
    expect(blend(a, b, 0.5).bow.x).toBeCloseTo((a.bow.x + b.bow.x) / 2, 6);
  });
});
