export interface Point {
  x: number;
  y: number;
}

const NS = 'http://www.w3.org/2000/svg';
export const D2R = Math.PI / 180;
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
export const easeOut = (t: number) => 1 - (1 - t) ** 3;

export function el(name: string, attrs: Record<string, string | number> = {}, parent?: Element): SVGElement {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  parent?.appendChild(e);
  return e;
}

/**
 * Two-bone IK. Returns the elbow and hand for a limb from `a` toward `b`. `bend` picks the side the elbow goes: 1 bends
 * clockwise from the line (down, for an arm reaching right) and -1 the other way, both exact. Between them the elbow
 * slides across the line, as if it swung toward the viewer: both bones look shorter for a moment and overlap a little
 * more, so a change of side never jumps and nothing comes apart.
 */
export function ik(a: Point, b: Point, l1: number, l2: number, bend: number) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = clamp(Math.hypot(dx, dy), 0.001, l1 + l2 - 0.5);
  const len = Math.hypot(dx, dy) || 1e-9;
  const ux = len > 1e-6 ? dx / len : 1;
  const uy = len > 1e-6 ? dy / len : 0;
  const along = clamp((l1 * l1 - l2 * l2 + d * d) / (2 * d), -l1, l1);
  const off = Math.sqrt(Math.max(0, l1 * l1 - along * along)) * clamp(bend, -1, 1);
  return {
    // clockwise of the line is (-uy, ux) in a y-down stage
    elbow: { x: a.x + ux * along - uy * off, y: a.y + uy * along + ux * off },
    hand: { x: a.x + ux * d, y: a.y + uy * d },
  };
}

/** Small seeded generator, so particles fall the same way for the same shot. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
