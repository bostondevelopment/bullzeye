/**
 * The dirt a hoof throws up, as a handful of short-lived sprites rather than one cloud that is
 * swapped for another.
 *
 * Every puff is dropped at the point the hoof is actually touching, in stage coordinates, into a
 * group that does not move with the body -- so the dust stays on the ground he scuffed it from
 * while he breathes and leans away over it. Nothing here ever outlives a cancel: `clear()` takes
 * the whole lot away in one go, which is what lets a shot interrupt a scrape with no tidying up.
 */

import { urlOf } from '../assets';
import cal from '../impatience.calibration.json';
import { el } from '../math';

interface DustCal {
  file: string;
  size: [number, number];
  /** Where in the sprite the dirt leaves the ground, measured from the art's own alpha. */
  emissionRoot: [number, number];
}
const dustCal = cal.dust as unknown as Record<string, DustCal>;

interface Puff {
  node: SVGElement;
  age: number;
  life: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  s0: number;
  s1: number;
  o0: number;
  /** The sprite's own proportions and root, in sprite pixels. */
  px: DustCal;
}

interface Spawn {
  /** ms after the hoof bites. */
  at: number;
  key: string;
  /** Width, in hoof widths. */
  size: [number, number];
  op: number;
  life: number;
  /** Stage units per second; negative x drifts back behind him. */
  v: [number, number];
  front?: boolean;
}

/**
 * One scrape's worth of dirt. Four puffs, never more than three alive together, the last gone
 * inside three quarters of a second.
 *
 * They drift back and up and grow as they go, the way a kicked-up cloud loses itself. Opacity is
 * deliberately low: this is dust catching the light, not smoke.
 */
const SCRAPE: Spawn[] = [
  { at: 0, key: 'contact', size: [0.65, 1.0], op: 0.8, life: 320, v: [-8, -3] },
  { at: 60, key: 'rake', size: [1.05, 1.6], op: 0.85, life: 420, v: [-26, -6] },
  { at: 260, key: 'cloud', size: [1.6, 2.15], op: 0.4, life: 520, v: [-12, -16] },
  { at: 380, key: 'fade', size: [1.95, 2.4], op: 0.17, life: 360, v: [-8, -12] },
];

/**
 * A landed stamp. A scrape drags the dirt one way; a stamp drives it out on both sides at once and
 * puts a low billow up the middle, so this set is deliberately symmetrical where SCRAPE is not.
 */
const STOMP: Spawn[] = [
  { at: 0, key: 'stomp', size: [1.0, 2.2], op: 0.72, life: 420, v: [-4, -11] },
  { at: 30, key: 'contact', size: [0.6, 1.3], op: 0.6, life: 300, v: [-20, -7] },
  { at: 30, key: 'rake', size: [0.8, 1.6], op: 0.5, life: 330, v: [15, -6] },
  { at: 150, key: 'cloud', size: [1.4, 2.3], op: 0.32, life: 460, v: [-7, -15] },
];

/** A few specks that get past him, off by default: they read as grit only on a big screen. */
const GRIT: Spawn = {
  at: 40,
  key: 'grit',
  size: [0.5, 0.75],
  op: 0.45,
  life: 300,
  v: [-30, -10],
  front: true,
};

export const SCRAPE_DUST_MS = Math.max(...SCRAPE.map((s) => s.at + s.life));
export const STOMP_DUST_MS = Math.max(...STOMP.map((s) => s.at + s.life));

export interface DustOptions {
  back: SVGElement;
  front: SVGElement;
  /** How wide his hoof is in stage units, so the cloud is always sized against him. */
  hoofWidth: number;
  /** Foreground specks. Off unless the lab turns them on. */
  grit?: boolean;
}

export function createDust(o: DustOptions) {
  const live: Puff[] = [];
  const queued: { at: number; spec: Spawn; x: number; y: number }[] = [];
  let t = 0;
  /** Set once a sprite fails to decode, after which this scrape simply raises no dust. */
  let broken = false;

  function add(spec: Spawn, x: number, y: number) {
    const px = dustCal[spec.key];
    if (!px || broken) return;
    // `urlOf` throws on a sprite that is not in the build. A scrape with no dust is a small loss; a
    // thrown error in the middle of a frame is not.
    let href: string;
    try {
      href = urlOf(px.file);
    } catch {
      broken = true;
      return;
    }
    const node = el('image', {
      href,
      // The sprites are soft gradients; letting the browser smooth them is right.
      'image-rendering': 'auto',
    });
    node.addEventListener('error', () => {
      broken = true;
      node.remove();
    });
    o[spec.front ? 'front' : 'back'].appendChild(node);
    live.push({
      node,
      age: 0,
      life: spec.life,
      x,
      y,
      vx: spec.v[0],
      vy: spec.v[1],
      s0: spec.size[0],
      s1: spec.size[1],
      o0: spec.op,
      px,
    });
  }

  return {
    /** The hoof has bitten at `(x, y)` in the stage. Lays out one scrape's worth of dust. */
    scrape(x: number, y: number) {
      if (broken) return;
      for (const spec of SCRAPE) queued.push({ at: t + spec.at, spec, x, y });
      if (o.grit) queued.push({ at: t + GRIT.at, spec: GRIT, x, y });
    },

    /** A hoof has landed flat at `(x, y)`. Throws dirt out both ways. */
    stomp(x: number, y: number) {
      if (broken) return;
      for (const spec of STOMP) queued.push({ at: t + spec.at, spec, x, y });
    },

    step(dt: number) {
      t += dt;
      for (let i = queued.length - 1; i >= 0; i--) {
        const q = queued[i] as (typeof queued)[number];
        if (t < q.at) continue;
        queued.splice(i, 1);
        add(q.spec, q.x, q.y);
      }
      for (let i = live.length - 1; i >= 0; i--) {
        const p = live[i] as Puff;
        p.age += dt;
        if (p.age >= p.life) {
          p.node.remove();
          live.splice(i, 1);
          continue;
        }
        const u = p.age / p.life;
        p.x += (p.vx * dt) / 1000;
        p.y += (p.vy * dt) / 1000;
        // Grows as it spreads, and fades on a curve so it thins out rather than switching off.
        const w = o.hoofWidth * (p.s0 + (p.s1 - p.s0) * u);
        const h = (w * p.px.size[1]) / p.px.size[0];
        // Anchored by the sprite's measured root rather than its corner, so the cloud hangs off the
        // spot the hoof is actually in and trails away from it.
        const f = w / p.px.size[0];
        p.node.setAttribute('x', (p.x - p.px.emissionRoot[0] * f).toFixed(2));
        p.node.setAttribute('y', (p.y - p.px.emissionRoot[1] * f).toFixed(2));
        p.node.setAttribute('width', w.toFixed(2));
        p.node.setAttribute('height', h.toFixed(2));
        p.node.setAttribute('opacity', (p.o0 * (1 - u) ** 1.6).toFixed(3));
      }
    },

    /** Everything gone at once: nothing queued, nothing drifting, nothing left in the DOM. */
    clear() {
      queued.length = 0;
      for (const p of live) p.node.remove();
      live.length = 0;
    },

    get count() {
      return live.length;
    },
    get pending() {
      return queued.length;
    },
    set grit(on: boolean) {
      o.grit = on;
    },
  };
}

/** Pulls every dust sprite into the browser's cache, so the first scrape of a session is not the one that stutters. */
export async function preloadDust(): Promise<boolean> {
  const files = [
    ...new Set([...SCRAPE, ...STOMP, GRIT].map((s) => dustCal[s.key]?.file).filter((f): f is string => !!f)),
  ];
  const got = await Promise.all(
    files.map((f) => {
      let href: string;
      try {
        href = urlOf(f);
      } catch {
        return Promise.resolve(false);
      }
      return new Promise<boolean>((done) => {
        const img = new Image();
        img.onload = () => done(true);
        img.onerror = () => done(false);
        img.src = href;
      });
    }),
  );
  return got.every(Boolean);
}
