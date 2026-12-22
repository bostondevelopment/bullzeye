import { describe, expect, it } from 'vitest';
import { BIRD_LOOP, BIRD_REST, birdIdle } from '../../src/client/shot/bird';

const loop = () => Array.from({ length: BIRD_LOOP / 10 }, (_, i) => birdIdle(i * 10, false));

describe('bird at rest', () => {
  it('holds still with reduced motion', () => {
    for (const ms of [0, 1000, 3200, 8800]) expect(birdIdle(ms, true)).toEqual(BIRD_REST);
  });

  it('beats its wing slowly, mostly below where it was painted, so the cut by the tail never opens', () => {
    const wings = loop().map((p) => p.wing);
    expect(Math.max(...wings)).toBeLessThanOrEqual(2.01);
    expect(Math.min(...wings)).toBeLessThan(-8);
  });

  it('never jumps: position, pitch and wing move a little at a time', () => {
    const poses = loop();
    for (let i = 1; i < poses.length; i++) {
      const [a, b] = [poses[i - 1], poses[i]] as const;
      if (!a || !b || a.frame || b.frame) continue; // the flurry swaps pictures
      expect(Math.abs(b.y - a.y)).toBeLessThan(1);
      expect(Math.abs(b.rot - a.rot)).toBeLessThan(10); // a peck is a quick dip
      expect(Math.abs(b.wing - a.wing)).toBeLessThan(1);
    }
  });

  it('stays in place, facing the same way', () => {
    for (const p of loop()) {
      expect(p.sx).toBeGreaterThan(0);
      expect(p.x).toBe(0);
    }
  });

  it('flutters with the wingbeat pictures only in one short burst', () => {
    const fluttering = loop().filter((p) => p.frame > 0);
    expect(fluttering.length).toBeGreaterThan(30);
    expect(fluttering.length).toBeLessThan(80);
  });
});
