import { describe, expect, it } from 'vitest';
import { sceneWidthFor } from '../../src/client/components/ShotScene';
import { RIG, scaleCharacter, shiftTarget } from '../../src/client/shot/rigData';
import { layoutFor, MAX_WIDTH, MIN_WIDTH } from '../../src/client/shot/sceneLayout';

/** Where the board's centre and Bully's chest land, as a share of the visible width. */
const shares = (w: number) => {
  const l = layoutFor(w, RIG.board.center[0]);
  return { bully: (70 - l.x0) / l.w, target: (RIG.board.center[0] + l.shift - l.x0) / l.w, l };
};

describe('wide scenes', () => {
  it('keep the original composition at 400 units', () => {
    const l = layoutFor(400, RIG.board.center[0]);
    expect(l.shift).toBeCloseTo(0, 6);
    expect(l.env.scale).toBe(1);
    expect(l.spread).toBe(0);
  });

  it('move Bully and the target apart as the scene widens, and never closer', () => {
    let last = -1;
    for (let w = MIN_WIDTH; w <= MAX_WIDTH; w += 20) {
      const gap = RIG.board.center[0] + layoutFor(w, RIG.board.center[0]).shift - 70;
      expect(gap).toBeGreaterThanOrEqual(last);
      last = gap;
    }
    const wide = shares(800);
    expect(wide.bully).toBeCloseTo(0.21, 2);
    expect(wide.target).toBeCloseTo(0.78, 2);
  });

  it('cover the whole width with scenery scaled evenly, never stretched', () => {
    for (const w of [400, 560, 720, 800, 960]) {
      const { l } = shares(w);
      expect(l.env.x).toBeCloseTo(l.x0, 6);
      expect(400 * l.env.scale).toBeCloseTo(l.w, 6);
      expect(l.env.y).toBeLessThanOrEqual(4); // the top of the picture is above the top of the view
    }
  });

  it('move the whole target and nothing of Bully', () => {
    const m = scaleCharacter(RIG, 1);
    const s = shiftTarget(m, 50);
    expect(s.board.center[0]).toBe(m.board.center[0] + 50);
    for (const [name, p] of Object.entries(s.parts)) {
      const before = m.parts[name]?.pos[0] ?? 0;
      const moved = ['stand', 'board', 'bird'].includes(p.container);
      expect(p.pos[0]).toBeCloseTo(moved ? before + 50 : before, 6);
    }
    expect(m.board.center[0]).toBe(RIG.board.center[0]); // the original is untouched
  });

  it('assume the calibrated board position before the rig data has loaded', () => {
    expect(layoutFor(640).x0).toBeCloseTo(layoutFor(640, RIG.board.center[0]).x0, 6);
    expect(layoutFor(640).shift).toBeCloseTo(layoutFor(640, RIG.board.center[0]).shift, 6);
  });

  it('pick a width from the shape of the stage, in steps', () => {
    expect(sceneWidthFor(400, 302)).toBe(400);
    expect(sceneWidthFor(300, 400)).toBe(MIN_WIDTH);
    expect(sceneWidthFor(1440, 567)).toBe(760);
    expect(sceneWidthFor(4000, 300)).toBe(MAX_WIDTH);
    expect(sceneWidthFor(0, 0)).toBe(MIN_WIDTH);
  });
});
