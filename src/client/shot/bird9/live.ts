/**
 * The V9 bird as the scene already knows how to drive one.
 *
 * `birdRig.buildBird` has one job in the scene: it is handed `t` -- 0 while the bird is perched,
 * rising to 1 as it clears off when the arrow comes -- and it draws something. This wraps the V9
 * sequences in exactly that contract, so the bird owns its own files: not `rig.ts`, not
 * `rig.json`, not the scene knows which bird is drawn.
 *
 * The bird keeps its own clock on purpose. The brief asks for its movement to be independent of
 * the archer, the timer and the scoring timeline, and the simplest way to mean that is for nothing
 * here to read any of them.
 */

import { RIG } from '../rigData';
import { decide, gapFor, type Playing, type Repertoire } from './director';
import type { Side } from './frames';
import { GROUPS } from './frames';
import {
  type BirdPlacement,
  blinkPlan,
  chirpPlan,
  framesOf,
  homecomingPlan,
  lookPlan,
  type Plan,
  type Point,
  perchedPlan,
  perchShufflePlan,
  sample,
  takeoffPlan,
} from './motion';
import { allReady, warm } from './sprites';
import { type BirdView, buildBirdView } from './view';

/**
 * Where the toes go: the top of the target.
 *
 * The rim is world geometry, not artwork -- the board's outer circle, straight out of the rig --
 * so the contact point is computed, never eyeballed against a picture. `x0, y0` is the bird's own
 * anchor in the rig, which has already been through whatever shift the layout applied to the
 * target, so the x of that anchor is the x of the board's centre however wide the window is. Only
 * the height has to be worked out, and the board's y never moves.
 *
 * The result is the point where the circle's topmost pixel is, and the sprite is registered by
 * its toes, so the feet sit on the rim with no float and no sinking in at any size.
 */
export function perchPoint(x0: number): Point {
  return { x: x0, y: RIG.board.center[1] - RIG.board.rimRadius };
}

/** The top of the board's outer rim, as world geometry. What the lab measures contact against. */
export function rimTop(x = RIG.board.center[0]): Point {
  return { x, y: RIG.board.center[1] - RIG.board.rimRadius };
}

export interface LiveBird {
  /** `t`: 0 perched, 1 gone. Mirrors the old bird's contract. */
  set(t: number): void;
  destroy(): void;
}

/**
 * Builds the V9 bird into `parent`, facing `side`.
 *
 * Sprites are fetched in waves -- the perch first so the first paint is quick, then the small
 * idle poses, and the departure only once the bird is actually on screen -- so a player who
 * answers fast never waits on a bird. Nothing here blocks: a wave that has not landed simply
 * means the director picks something else, or nothing.
 */
/** Everything the bird can do, from the way it is facing. */
export function repertoireFor(side: Side, at: Point): Repertoire {
  return {
    perched: perchedPlan(side, at),
    idles: [
      blinkPlan(side, at),
      chirpPlan(side, at),
      lookPlan(side, at),
      // Shuffling right round on the rim and back. A look turns only the head; this turns the
      // whole bird, and between the two routes it is what puts all eight perched views on screen.
      perchShufflePlan(side, 'front', at),
      perchShufflePlan(side, 'rear', at),
    ],
    leaving: takeoffPlan(side, at),
    // Back in from the side it left toward, and round on the rim to face the way it started.
    returning: homecomingPlan(side, at),
  };
}

/**
 * The waves of sprites the bird fetches, in the order it fetches them.
 *
 * Ordered by when each is first wanted, because the bird is scenery and must never be the reason
 * a question is slow: the perched pose for the first paint, the small idles a second or two
 * later, the shuffle round the rim within the first half-minute, the departure only at the shot
 * and the way home only after it. Every wave after the first is behind the first paint.
 *
 * Exported so a test can prove that everything in the repertoire is actually reachable. A plan
 * whose sprites are never warmed is skipped for ever and in silence, which is how the turn, the
 * landing and the whole flight set managed to sit unplayed outside the lab.
 */
export function warmWaves(side: Side, rep: Repertoire): string[][] {
  return [GROUPS.perch(side), GROUPS.idle(side), GROUPS.shuffle(), framesOf(rep.leaving), framesOf(rep.returning)];
}

export function buildLiveBird(parent: Element, at: Point, side: Side = 'right'): LiveBird {
  const view: BirdView = buildBirdView(parent);
  view.setPerch(at.x, at.y);

  const rep = repertoireFor(side, at);

  /**
   * The last `t` the scene asked for, so a wave of sprites that lands late can repaint.
   *
   * This matters more than it sounds. A player who prefers reduced motion gets a scene that stops
   * animating after a frame or two, so `set` may be called once, or not yet at all, and either
   * way the call can easily come before the first sprite has decoded. Without this the bird would
   * simply never appear for them. Not having been asked yet means perched, which is `t` of 0.
   */
  let lastT: number | null = null;
  const repaint = () => draw(lastT ?? 0);

  const waves = warmWaves(side, rep);
  void waves.reduce((chain, wave) => chain.then(() => warm(wave)).then(repaint), Promise.resolve()).catch(() => {});

  const since = performance.now();
  let doing: Playing | null = null;
  let nextIdle = since + gapFor(0);
  let away = false;

  /**
   * A breath, with the toes nailed down.
   *
   * Every perched sprite registers its foot at about 0.97 of its height, so scaling the picture
   * about that point lifts the chest without moving the feet a pixel off the rim. It is a little
   * under two per cent, which is a hair on screen -- but a bird holding one frame perfectly rigid
   * for seconds at a time is the thing that reads as a sticker, and this is what stops it.
   */
  const breathe = (a: BirdPlacement, now: number): BirdPlacement => {
    if (a.grip < 1 || !a.foot || !a.frame.footAnchor) return a;
    const k = 1 + 0.019 * Math.sin((now / 1700) * 2 * Math.PI);
    const [fx, fy] = a.frame.footAnchor;
    const h = a.h * k;
    const w = a.w * (2 - k);
    return { ...a, w, h, x: a.foot.x - w * fx, y: a.foot.y - h * fy };
  };

  const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const haveFrames = (p: Plan) => allReady(framesOf(p));

  const draw = (t: number) => {
    const now = performance.now();
    const d = decide(rep, { now, since, t, haveFrames, still, doing, nextIdle, away });
    doing = d.doing;
    nextIdle = d.nextIdle;
    away = d.away;

    if (!d.plan) {
      view.set(null);
      return;
    }
    view.set(still ? sample(d.plan, d.ms) : breathe(sample(d.plan, d.ms), now));
  };

  return {
    set(t: number) {
      lastT = t;
      draw(t);
    },
    destroy() {
      view.destroy();
    },
  };
}
