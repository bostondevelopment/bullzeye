/**
 * Bully getting restless while you decide.
 *
 * Three signals, each once per question: he loosens a shoulder, he scrapes the dirt, and he glances
 * your way. All of it is painted over an idle that was already running and reads the countdown
 * without touching it, so nothing here can change what a question is worth or how long you have.
 *
 * There is exactly one clock in it -- `t`, advanced by the frames the scene is already drawing --
 * and exactly one way out: `cancel()`, which drops the gesture and sweeps up the dust in the same
 * breath. Everything that has to interrupt him, a locked-in guess above all, calls that.
 */

import { fidgetArtReady, glanceArtReady } from '../assets';
import { clamp, type Point } from '../math';
import type { Pose } from '../rig';
import { createDust, preloadDust } from './dust';
import { impatienceEnabled, realGlanceEnabled } from './flag';
import { hoofWidth, pawFrame, plantedLegs, SCRAPE_MS } from './legs';
import { cameraGlance, type GlanceDriver, loosenShoulders, pupilGlance, SHOULDER_MS } from './motion';
import { decide, IMPATIENCE, type Now, nothingSpent, type ScheduleConfig, type Stage } from './schedule';

export type { Stage } from './schedule';
export { IMPATIENCE, STAGES } from './schedule';
export { impatienceEnabled };

export interface ImpatienceOptions {
  dustBack: SVGElement;
  dustFront: SVGElement;
  /** Character space to stage, as the poser maps it, so the phone's bigger Bully carries through. */
  at: (p: Point) => Point;
  /** The character's scale, for the gestures that are measured as a fraction of him. */
  k: number;
  /** Which leg paws. The near one reads better; the far one is there for the lab to compare. */
  side?: 'near' | 'far';
  /** Swappable, so real front-facing head art can take over the glance without touching anything else. */
  glance?: GlanceDriver;
  config?: ScheduleConfig;
}

export interface Impatience {
  /** Called once per idle frame with the pose the game would otherwise draw. */
  frame(base: Pose, dt: number, now: Now, shoulders: { bow: Point; draw: Point }): Pose;
  /** Start a gesture regardless of the clock. For the lab only. */
  force(stage: Stage | null): void;
  /** Stop everything this instant and leave no trace. */
  cancel(): void;
  /** A new question: he may be impatient all over again. */
  reset(): void;
  setSide(side: 'near' | 'far'): void;
  setGrit(on: boolean): void;
  /** How well the round is going, 0 to 1. Colours the glance and nothing else. */
  setSwagger(v: number): void;
  /** Picks the glance: the pupil slide, or the real head turn. Ignored while one is running. */
  setGlance(name: 'pupil' | 'turn'): void;
  /** Which glance is currently selected. */
  readonly glanceName: string;
  readonly active: Stage | null;
  readonly t: number;
  destroy(): void;
}

export function createImpatience(o: ImpatienceOptions): Impatience {
  const config = o.config ?? IMPATIENCE;
  // Which glance he gives. The pupil slide is the one the game shipped with and the one it falls
  // back to; the head turn needs art that may not be there, and approval that may not be given,
  // so it is only ever switched on deliberately.
  let glance: GlanceDriver = o.glance ?? pupilGlance;
  if (!o.glance && realGlanceEnabled()) {
    void glanceArtReady().then((ok) => {
      if (ok && active !== 'glance') glance = cameraGlance;
    });
  }
  let side: 'near' | 'far' = o.side ?? 'near';
  const dust = createDust({ back: o.dustBack, front: o.dustFront, hoofWidth: hoofWidth(side) * o.k });
  let spent = nothingSpent();
  let active: Stage | null = null;
  let t = 0;
  let forced = false;
  /** Set if a dust sprite will not decode, after which he scrapes in silence rather than not at all. */
  let dusty = true;
  void preloadDust().then((ok) => {
    dusty = ok;
  });
  /**
   * Whether the split-leg art is actually there. Until it is, the scrape is skipped rather than
   * attempted: the pieces replace the painted leg, so drawing them when they will not decode would
   * leave him standing on nothing. The other two gestures need no art and run regardless.
   */
  let canPaw = false;
  void fidgetArtReady().then((ok) => {
    canPaw = ok;
  });
  let swagger = 0;

  const lengthOf = (s: Stage) => (s === 'glance' ? glance.durationMs : s === 'scrape' ? SCRAPE_MS : SHOULDER_MS);

  function stop() {
    active = null;
    t = 0;
    forced = false;
    dust.clear();
  }

  return {
    frame(base, dt, now, shoulders) {
      dust.step(dt);
      if (active === null && !forced) {
        const d = decide({ ...now, busy: false }, canPaw ? spent : { ...spent, scrape: true }, config);
        for (const s of d.drop) spent[s] = true;
        if (d.play) {
          active = d.play;
          spent[d.play] = true;
          t = 0;
        }
      }
      if (active === null) return base;

      const was = t;
      t += dt;
      if (was > 0 && t >= lengthOf(active)) {
        // Finished of its own accord: the last frame of every gesture is the resting pose, so there
        // is nothing to ease back from.
        stop();
        return base;
      }

      if (active === 'shoulders') return loosenShoulders(base, t, o.k, shoulders);
      if (active === 'glance') return glance.apply(base, t, swagger);

      const paw = pawFrame(t, side, was);
      if (paw.bite && paw.contact && dusty) {
        const at = o.at(paw.contact);
        dust.scrape(at.x, at.y);
      }
      return {
        ...base,
        // The dip is an offset, so it scales with him rather than staying a fixed few pixels.
        body: { x: base.body.x + paw.body.x * o.k, y: base.body.y + paw.body.y * o.k },
        legs: {
          near: { ...paw.legs.near, ankle: o.at(paw.legs.near.ankle) },
          far: { ...paw.legs.far, ankle: o.at(paw.legs.far.ankle) },
        },
      };
    },

    force(stage) {
      stop();
      if (!stage) return;
      if (stage === 'scrape' && !canPaw) return;
      forced = true;
      active = stage;
      t = 0;
    },

    cancel: stop,

    reset() {
      stop();
      spent = nothingSpent();
    },

    setSide(s) {
      side = s;
      dust.grit = false;
    },
    setGrit(on) {
      dust.grit = on;
    },
    setSwagger(v) {
      swagger = clamp(v);
    },

    setGlance(name) {
      // Never mid-gesture: swapping drivers under a running glance would leave the alternate head
      // on screen with nothing to take it off again.
      if (active === 'glance') return;
      glance = name === 'turn' ? cameraGlance : pupilGlance;
    },

    get glanceName() {
      return glance.name;
    },

    get active() {
      return active;
    },
    get t() {
      return t;
    },

    destroy() {
      stop();
    },
  };
}

/** The two legs standing still, for anything that wants to draw the split pieces at rest. */
export { plantedLegs };
