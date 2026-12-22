/**
 * What the bird should be doing, as a decision rather than a drawing.
 *
 * This is the part worth testing, so it is the part with no DOM in it. Given the time, how far the
 * departure has got, which sprites have actually arrived and whether the player wants less motion,
 * it says which plan to sample and how far into it. `live.ts` does the drawing; the lab can ask
 * the same questions without a browser.
 *
 * Everything here is a pure function of its arguments. In particular nothing reads the clock, the
 * score, the timer or the question: the brief asks for the bird's movement to be independent of
 * the archer, the timer and the scoring timeline, and a function that cannot see them cannot
 * depend on them.
 */

import type { Plan } from './motion';

/** The bird's repertoire while it waits, how it leaves, and how it gets home again. */
export interface Repertoire {
  perched: Plan;
  /** Blink, chirp, look about, shift round on the rim. Played one at a time, between spells of sitting still. */
  idles: Plan[];
  leaving: Plan;
  /** Flying back in and settling on the rim, once the arrow is spent. */
  returning: Plan;
}

export interface Conditions {
  /** Milliseconds on the bird's own clock. */
  now: number;
  /** When the bird started. */
  since: number;
  /** 0 while perched, rising to 1 as the arrow comes. */
  t: number;
  /** Whether every sprite a plan needs has arrived. */
  haveFrames: (p: Plan) => boolean;
  /** `prefers-reduced-motion`. */
  still: boolean;
  /** What was decided last time, so an idle in progress is allowed to finish. */
  doing: Playing | null;
  /** When the next idle may begin. */
  nextIdle: number;
  /** What the last decision said: whether the bird is off the rim. */
  away: boolean;
}

/** An idle that is part-way through. */
export interface Playing {
  plan: Plan;
  at: number;
}

export interface Decision {
  /** What to sample, or null to draw nothing at all. */
  plan: Plan | null;
  /** How far into it, in milliseconds. */
  ms: number;
  /** The idle in progress, to hand back next time. */
  doing: Playing | null;
  /** When the next idle may begin. */
  nextIdle: number;
  /** Whether the bird is off the rim, to hand back next time. */
  away: boolean;
}

/**
 * How long the bird sits still between idles, at the shortest and the longest.
 *
 * It used to be a flat 4200 ms, which is long enough that the bird reads as a painted decoration
 * most of the time, and regular enough to notice once you have. A spread, picked from the clock,
 * keeps it a bird.
 */
export const IDLE_GAP_MS = 4200;
export const IDLE_GAP_MIN = 1500;
export const IDLE_GAP_MAX = 5200;

/**
 * A number in 0..1 from an integer, well enough spread for picking gaps and actions.
 *
 * Deliberately not `Math.random`: everything in this file is a pure function of its arguments, so
 * two birds given the same clock agree and a test can say exactly what will happen next.
 */
function scatter(n: number): number {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

/** How long to wait before the `n`th idle. */
export function gapFor(n: number): number {
  return IDLE_GAP_MIN + scatter(n) * (IDLE_GAP_MAX - IDLE_GAP_MIN);
}

/**
 * Which idle to play, by weight rather than in rotation.
 *
 * A bird blinks far more often than it calls, and shifts round on its perch less often still.
 * Round-robin gave all three equal billing, which is what made the old loop sound like a
 * metronome even after the gaps were varied.
 */
export function pickIdle(ready: Plan[], n: number): Plan {
  const weight = (p: Plan) =>
    p.name.startsWith('blink') ? 5 : p.name.startsWith('look') ? 3 : p.name.startsWith('chirp') ? 2 : 1;
  const total = ready.reduce((sum, p) => sum + weight(p), 0);
  let r = scatter(n + 0.5) * total;
  for (const p of ready) {
    r -= weight(p);
    if (r <= 0) return p;
  }
  return ready[ready.length - 1] as Plan;
}

export function decide(r: Repertoire, c: Conditions): Decision {
  if (c.t > 0) {
    // Leaving. An idle is abandoned mid-blink rather than finished: the arrow is coming, and the
    // departure has to start from the perch whatever the bird happened to be doing.
    if (!c.haveFrames(r.leaving)) return { plan: null, ms: 0, doing: null, nextIdle: c.nextIdle, away: true };
    return { plan: r.leaving, ms: Math.min(1, c.t) * r.leaving.ms, doing: null, nextIdle: c.nextIdle, away: true };
  }

  if (c.still) {
    // Reduced motion: the first frame of the perch, held. Still a bird, but not a moving one.
    // It is simply back on the rim, with no flight home to watch.
    return { plan: r.perched, ms: 0, doing: null, nextIdle: c.nextIdle, away: false };
  }

  let doing = c.doing;
  let nextIdle = c.nextIdle;

  if (c.away) {
    /*
     * The arrow is spent and the bird is off somewhere. It used to reappear on the rim between
     * one frame and the next, which is the single least alive thing it did: a bird that is
     * startled off a target has to come back, and the whole landing sequence existed for this
     * and had never once been played outside the lab.
     *
     * The landing carries its own flight in, so there is nothing to schedule in front of it.
     */
    if (c.haveFrames(r.returning)) {
      doing = { plan: r.returning, at: c.now };
      nextIdle = c.now + r.returning.ms + gapFor(Math.floor(c.now));
    }
  }

  if (doing && c.now - doing.at >= doing.plan.ms) doing = null;
  if (!doing && c.now >= nextIdle) {
    const ready = r.idles.filter(c.haveFrames);
    if (ready.length) {
      // A pure function of the clock, so two birds given the same time agree and a test can say
      // what will happen -- but weighted and unevenly spaced, so it does not read as a loop.
      const n = Math.floor(c.now / IDLE_GAP_MIN);
      doing = { plan: pickIdle(ready, n), at: c.now };
      nextIdle = c.now + doing.plan.ms + gapFor(n);
    } else {
      nextIdle = c.now + IDLE_GAP_MIN;
    }
  }

  if (doing) return { plan: doing.plan, ms: c.now - doing.at, doing, nextIdle, away: false };
  if (!c.haveFrames(r.perched)) return { plan: null, ms: 0, doing: null, nextIdle, away: false };
  return { plan: r.perched, ms: (c.now - c.since) % r.perched.ms, doing: null, nextIdle, away: false };
}
