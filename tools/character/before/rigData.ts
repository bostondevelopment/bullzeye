import type { Reaction } from '../../../src/domain/placement';
import json from './rig.json';

export type Theme = 'day' | 'night';
type Pair = [number, number];

export interface Part {
  container: 'env' | 'stand' | 'board' | 'bird' | 'body' | 'head' | 'arms' | 'bow' | 'arrow' | 'paws';
  file: string;
  size: Pair;
  pivot: Pair;
  pos: Pair;
  scale: number;
  rot: number;
  z: number;
  group?: string;
  face?: 'eye' | 'brow' | 'mouth' | 'extra';
  anchor?: string;
  paw?: string;
  role?: string;
  theme?: Theme;
}

export interface PoseTarget {
  bow?: Pair;
  bowRot?: number;
  draw?: Pair;
  eye?: string;
}

/** Built by scripts/artkit/export_production.py from the approved bully5 set. Lengths are in stage units (400 x 330). */
export interface RigData {
  unit: number;
  origin: Pair;
  layers: string[];
  markers: Record<string, Pair>;
  bones: { upper: number; fore: number };
  bow: {
    jointUpper: Pair;
    jointLower: Pair;
    notchUpper: Pair;
    notchLower: Pair;
    flexDeg: number;
    nockRest: number;
    drawPx: number;
    arrowLen: number;
    string: string;
    stringW: number;
    outline: string;
    outlineW: number;
  };
  board: { center: Pair; faceRadius: number; rimRadius: number; ringEdges: number[] };
  poses: Partial<Record<Reaction, PoseTarget>>;
  nightWash: { color: string; opacity: number };
  shadow: { color: string; strength: number; ry: number; widen: number };
  mobile: { breakpoint: number; charScale: number };
  parts: Record<string, Part>;
}

export const RIG = json as unknown as RigData;
export const STAGE = { w: 400, h: 330 };
/** Ground point between the hooves. The character grows about it on small screens. */
export const FEET: Pair = [70, 248];

/** A copy with the character, and everything it holds, enlarged by `k`. Target, scenery and bird keep their size. */
export function scaleCharacter(m: RigData, k: number): RigData {
  if (k === 1) return m;
  const c: RigData = structuredClone(m);
  const about = (p: Pair): Pair => [FEET[0] + k * (p[0] - FEET[0]), FEET[1] + k * (p[1] - FEET[1])];
  for (const [name, p] of Object.entries(c.markers)) c.markers[name] = about(p);
  c.bones.upper *= k;
  c.bones.fore *= k;
  for (const key of ['jointUpper', 'jointLower', 'notchUpper', 'notchLower'] as const) {
    c.bow[key] = [c.bow[key][0] * k, c.bow[key][1] * k];
  }
  c.bow.nockRest *= k;
  c.bow.drawPx *= k;
  c.bow.arrowLen *= k;
  for (const p of Object.values(c.parts)) {
    if (!['body', 'head', 'arms', 'paws', 'bow', 'arrow'].includes(p.container)) continue;
    p.scale *= k;
    if (p.container === 'body' || p.container === 'head') p.pos = about(p.pos);
  }
  return c;
}

/** A copy with the target, its stand, the rock beside it and the bird moved `d` stage units to the right. */
export function shiftTarget(m: RigData, d: number): RigData {
  if (d === 0) return m;
  const c: RigData = structuredClone(m);
  c.board.center = [c.board.center[0] + d, c.board.center[1]];
  for (const p of Object.values(c.parts)) {
    if (p.container === 'stand' || p.container === 'board' || p.container === 'bird') p.pos = [p.pos[0] + d, p.pos[1]];
  }
  return c;
}
