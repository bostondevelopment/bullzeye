import type { Shot } from '../../domain/placement';
import { glanceArtReady } from './assets';
import { birdIdle } from './bird';
import { createImpatience, type Impatience, impatienceEnabled } from './impatience';
import { createStomp } from './impatience/celebrate';

export { impatienceEnabled };

import { clamp, D2R, easeInOut, easeOut, el, lerp, type Point, rng } from './math';
import { blend, createPoser, linger, type Moment } from './poses';
import { buildRig, type Pose, type Rig } from './rig';
import { RIG, type RigData, scaleCharacter, shiftTarget, type Theme } from './rigData';
import { layoutFor } from './sceneLayout';

export { loadArt } from './assets';

/** Timeline of a shot in ms. The arrow lands 1.18 s in, and a miss a little later. */
const READY = 240;
const DRAW = 480;
const HOLD = 120;
const FLIGHT = 340;
const RELEASE = READY + DRAW + HOLD;
const SETTLE = 1100;
/** The bird is off this long after the arrow is loosed. */
const BIRD_LEAVES = 150;
const GRACE = 700;

const SHAKE = { bull: 5.5, inner: 4.2, strong: 3.4, outer: 2.6, edge: 1.8, miss: 0 };
const CHIPS = { bull: 0, inner: 1, strong: 0.9, outer: 0.75, edge: 0.6, miss: 0 };
const CONFETTI = ['#e2472b', '#f4b72e', '#4f93bf', '#43936f', '#ffffff'];
const SPARK = ['#f4b72e', '#ffffff'];
const STRAW = ['#dcb868', '#b8923f', '#f7f0dc'];
const TRAIL_MS = 150;
/** A low miss sticks in the ground in front of the stand. */
const GROUND: Point = { x: 232, y: 298 };

/**
 * Out of time with no answer: the biggest miss there is. The arrow goes up out of the picture, there is a beat with
 * nothing in the air, and it drops back into the dirt between Bully and the target. Times in ms.
 */
const LOST = {
  /** Steep enough to be absurd. Any steeper and the bow covers his face. */
  aim: -45 * D2R,
  up: 360,
  away: 520,
  down: 260,
  /** Clear of his bow on the left and, in the narrowest scene, of the target's rim on the right. */
  land: { x: 188, y: 297 } satisfies Point,
  /** With room to spare it lands farther back, because on a wide page the accuracy tray covers the near ground. */
  landWide: { x: 212, y: 224 } satisfies Point,
  /** How far the target must have moved right before there is that room. */
  roomyShift: 40,
  /** Nearly straight down, leaning a little. */
  fallAngle: 96 * D2R,
  /** How much of the head is in the dirt, in stage units along the shaft. */
  sunk: 10,
};

interface Particle {
  e: SVGElement;
  age: number;
  life: number;
  ring?: { from: number; to: number; w: number };
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  g: number;
  drag: number;
  dust: boolean;
}

/** What the scene needs to know about the answer clock. It only ever reads it. */
export interface SceneClock {
  elapsedMs: number;
  totalMs: number;
  running: boolean;
  /**
   * How long since the player last moved their guess, in ms; `Infinity` if they have not touched
   * it at all on this question. Bully reads this so he never cuts in mid-aim.
   */
  sinceAimMs: number;
  /**
   * How well the round is going so far, 0 to 1, which buys him a little swagger in the glance.
   * Decoration only: it is read, never written, and nothing he does changes a score.
   */
  swagger: number;
}

export interface SceneOptions {
  theme: Theme;
  /** Small screens draw the character larger. */
  narrow: boolean;
  /** No movement: Bully stands still, and shots show their result at once. */
  reduced: boolean;
  /** Width of the scene in stage units (400 to 800). Wider puts the target farther from Bully. */
  width?: number;
  /**
   * The answer clock, read once a frame. Given one, Bully grows visibly restless as it runs down.
   * He only ever reads it: nothing he does here can change what is left or what the question scores.
   */
  clock?: (() => SceneClock) | undefined;
}

/** The moments of a shot that make a noise, sent as the picture reaches them. */
export type ShotCue = 'draw' | 'release' | 'bird' | 'fall' | 'impact' | 'stomp';

export interface ShotOptions {
  shot: Shot;
  /** Show the result at once: reduced motion, or a scene rebuilt after the shot was played. */
  still: boolean;
  onImpact(): void;
  onSettled(): void;
  /** Not called for a shot shown `still`, which has no moments. */
  onCue?(cue: ShotCue): void;
}

export interface Scene {
  /** Bully waits for the next shot. This is how a new scene starts. */
  wait(): void;
  /** Takes a shot from wherever he is standing. */
  shoot(o: ShotOptions): void;
  /** Jumps to the settled result of the shot in progress. */
  skip(): void;
  setTheme(theme: Theme): void;
  setReduced(reduced: boolean): void;
  /** His restlessness, for the lab to drive by hand. */
  readonly impatience: Impatience;
  /** Draws the near ear as its own flicking piece instead of baked into the head. */
  setEarSplit(on: boolean): void;
  /** Lab only: runs the idle clock at `x` real time. 0 holds the frame where it is. */
  setTimeScale(x: number): void;
  /** Lab only: advances the idle by exactly `ms`, however the clock is set. */
  step(ms: number): void;
  destroy(): void;
}

/** Waiting is slow movement, so it is drawn at half rate to go easy on a phone's battery. */
const IDLE_FRAME = 30;
/** How long he takes to lower the bow again for the next question. */
const RETURN = 420;

/**
 * Bully and his target, inside an <svg>. The scene stays up for a whole round: he waits, shoots, and waits again.
 * Everything it creates or schedules is undone by destroy().
 */
export function createScene(svg: SVGElement, o: SceneOptions): Scene {
  const k = o.narrow ? RIG.mobile.charScale : 1;
  const layout = layoutFor(o.width ?? 400, RIG.board.center[0]);
  const m = shiftTarget(scaleCharacter(RIG, k), layout.shift);
  const root = el('g', {}, svg);
  const rig = buildRig(root, m, o.theme);
  const { env } = layout;
  if (env.scale !== 1)
    rig.env.setAttribute(
      'transform',
      `translate(${env.x.toFixed(2)} ${env.y.toFixed(2)}) scale(${env.scale.toFixed(4)})`,
    );
  const poser = createPoser(m, k);
  const tipX = m.bow.nockRest + m.bow.arrowLen;

  let { reduced } = o;
  let shot: ShotRun | null = null;
  let current: Pose = poser.idle(0, reduced);
  let from: Pose | null = null; // the reaction he is coming back from
  let waited = 0;
  let birdClock = 0;
  let raf = 0;
  let last = 0;
  let timeScale = 1;

  const imp = createImpatience({ dustBack: rig.dustBack, dustFront: rig.dustFront, at: poser.at, k });
  // The idle has always flicked his ear and the expressions have always turned it; until the ear
  // is its own piece none of that shows, because it is painted into the head. Switch it on as
  // soon as the art is there, and simply leave it painted on if it never arrives.
  void glanceArtReady().then((ok) => {
    if (ok) rig.setEarSplit(true);
  });
  /** Where the shot on screen sends its cues. */
  let onCue: ShotOptions['onCue'];
  const stomp = createStomp({
    dustBack: rig.dustBack,
    dustFront: rig.dustFront,
    at: poser.at,
    k,
    onStrike: () => onCue?.('stomp'),
  });
  /** Set while the shot on screen earned a celebration, and cleared once it has had it. */
  let cheer = false;
  // A tab put in the background freezes the frame loop, so a gesture would otherwise come back
  // half-played with its dust hanging in the air. Dropping it on the way out is cheaper than
  // catching it up, and the schedule's window keeps him from making up for lost time on return.
  const onHidden = () => {
    if (document.visibilityState !== 'hidden') return;
    imp.cancel();
    stomp.cancel();
  };
  document.addEventListener('visibilitychange', onHidden);

  const show = (p: Pose) => {
    current = p;
    rig.apply(p);
  };
  function renderIdle(dt = 0) {
    const u = from ? easeInOut(clamp(waited / RETURN)) : 1;
    if (u >= 1) from = null;
    let p = poser.idle(waited, reduced);
    if (from) p = blend(from, p, u);
    // Reduced motion gets the plain idle: the whole point of these gestures is movement, so there
    // is no quieter version of them worth showing.
    if (!reduced && o.clock) {
      const c = o.clock();
      const mk = (name: 'shoulderBow' | 'shoulderDraw') => {
        const [mx, my] = m.markers[name] ?? [0, 0];
        return { x: mx + m.origin[0] + p.body.x, y: my + m.origin[1] + p.body.y };
      };
      const sh = { bow: mk('shoulderBow'), draw: mk('shoulderDraw') };
      imp.setSwagger(c.swagger);
      p = imp.frame(p, dt, { ...c, busy: false }, sh);
    }
    show(p);
    const { bow } = current;
    const a = bow.rot * D2R;
    rig.arrow.setAttribute(
      'transform',
      `translate(${(bow.x + tipX * Math.cos(a)).toFixed(2)},${(bow.y + tipX * Math.sin(a)).toFixed(2)}) rotate(${bow.rot.toFixed(2)})`,
    );
    rig.arrow.setAttribute('opacity', clamp(u * 2 - 1).toFixed(2));
    rig.setBird(0, 0, birdIdle(birdClock, reduced));
  }

  const run = () => {
    cancelAnimationFrame(raf);
    last = performance.now();
    raf = requestAnimationFrame(tick);
  };
  function tick(now: number) {
    raf = requestAnimationFrame(tick);
    // Real time, so a slow phone drops frames instead of stretching the shot. A long pause (a hidden tab) counts as one step.
    const real = clamp(now - last, 0, 100);
    if ((!shot || shot.settled) && real < IDLE_FRAME) return;
    last = now;
    const dt = real * timeScale;
    if (dt === 0) return;
    birdClock += dt;
    if (!shot) {
      waited += dt;
      renderIdle(dt);
    } else if (shot.settled) {
      waited += dt;
      if (cheer) {
        cheer = false;
        stomp.start();
      }
      // Over the reaction, never instead of it: the arms, face and bow are the shot's to hold.
      rig.apply(stomp.frame(linger(current, waited), dt));
    } else {
      shot.step(dt);
      waited = 0;
    }
  }

  function wait() {
    // A fresh question, so he is allowed to be impatient all over again.
    imp.reset();
    stomp.cancel();
    cheer = false;
    if (shot) {
      shot.destroy();
      shot = null;
      from = reduced ? null : current;
    }
    waited = 0;
    rig.board.setAttribute('transform', '');
    rig.setStuck(false);
    rig.setHole(null);
    renderIdle();
    if (reduced) cancelAnimationFrame(raf);
    else run();
  }

  wait();
  return {
    wait,
    shoot(options) {
      // The shot owns him from here: anything he was doing to pass the time goes, dust and all.
      imp.cancel();
      stomp.cancel();
      // A bullseye earns a stamp once the arrow has settled. Not on a scene rebuilt onto a result
      // that was already shown, or he would celebrate again every time the window is resized.
      cheer = !reduced && options.shot.perfect && !options.still;
      onCue = options.onCue;
      shot?.destroy();
      shot = startShot(
        {
          rig,
          m,
          poser,
          narrow: o.narrow,
          shift: layout.shift,
          spread: layout.spread,
          start: current,
          show,
          birdClock: () => birdClock,
        },
        options,
      );
      waited = 0;
      if (reduced) cancelAnimationFrame(raf);
      else run();
    },
    skip: () => shot?.finish(),
    setTheme: rig.setTheme,
    setReduced(v) {
      if (v === reduced) return;
      reduced = v;
      if (v) {
        imp.cancel();
        stomp.cancel();
        cheer = false;
        cancelAnimationFrame(raf);
        if (shot) shot.finish();
        else wait();
      } else run();
    },
    impatience: imp,
    setEarSplit(on) {
      rig.setEarSplit(on);
    },
    setTimeScale(x) {
      timeScale = Math.max(0, x);
    },
    step(ms) {
      if (shot) return;
      waited += ms;
      birdClock += ms;
      renderIdle(ms);
    },
    destroy() {
      document.removeEventListener('visibilitychange', onHidden);
      imp.destroy();
      stomp.destroy();
      cancelAnimationFrame(raf);
      shot?.destroy();
      root.remove();
    },
  };
}

interface Stage {
  rig: Rig;
  m: RigData;
  poser: ReturnType<typeof createPoser>;
  narrow: boolean;
  /** How far the target was moved right, and how wide the scene is (0 to 1). */
  shift: number;
  spread: number;
  /** The pose the shot begins from. */
  start: Pose;
  show(p: Pose): void;
  /** The bird's own clock, which runs on through shots so it never jumps between one thing and the next. */
  birdClock(): number;
}

interface ShotRun {
  readonly settled: boolean;
  step(dt: number): void;
  finish(): void;
  destroy(): void;
}

/** One shot, from raising the bow to the settled result. */
function startShot({ rig, m, poser, narrow, shift, spread, start, show, birdClock }: Stage, o: ShotOptions): ShotRun {
  const { shot } = o;
  const { pose } = poser;
  const [cx, cy] = m.board.center;
  const R = m.board.faceRadius;
  const L = m.bow.arrowLen;
  const nockX = (d: number) => m.bow.nockRest - m.bow.drawPx * d;

  // ---- the shot
  const lost = shot.noAnswer;
  const inGround = lost || (shot.ring === 'off' && !shot.high);
  const flyBy = shot.ring === 'off' && !inGround;
  const hit = lost
    ? shift > LOST.roomyShift
      ? LOST.landWide
      : LOST.land
    : inGround
      ? { x: GROUND.x + shift, y: GROUND.y }
      : { x: cx + shot.x * R, y: cy + shot.y * R };
  // the bow arm swings about the shoulder to aim, so where the bow ends up depends a little on the aim itself
  const aimFrom = (g: Point) => clamp(Math.atan2(hit.y - g.y, hit.x - g.x), -14 * D2R, 14 * D2R);
  const aim = lost ? LOST.aim : aimFrom(poser.gripAt(aimFrom(poser.grip)));
  const grip = poser.gripAt(aim);
  const dir = { x: Math.cos(aim), y: Math.sin(aim) };
  const tip = { x: grip.x + (nockX(1) + L) * dir.x, y: grip.y + (nockX(1) + L) * dir.y };
  const dist = Math.hypot(hit.x - tip.x, hit.y - tip.y);
  const off = Math.acos(clamp((dir.x * (hit.x - tip.x) + dir.y * (hit.y - tip.y)) / dist, -1, 1));
  const reach = dist / (2 * Math.max(0.35, Math.cos(off)));
  const ctrl = { x: tip.x + dir.x * reach, y: tip.y + dir.y * reach };
  const endLen = Math.hypot(hit.x - ctrl.x, hit.y - ctrl.y) || 1;
  const end = { x: (hit.x - ctrl.x) / endLen, y: (hit.y - ctrl.y) / endLen };
  const endAngle = lost ? LOST.fallAngle : Math.atan2(end.y, end.x);
  // a longer range takes a little longer, so the arrow is still easy to follow
  const flight = lost ? LOST.up + LOST.away + LOST.down : (flyBy ? FLIGHT * 1.45 : FLIGHT) * (1 + 0.45 * spread);
  const past = flyBy ? 1.9 : 1; // how far along its path the arrow goes; above 1 it flies on past the target
  const impactAt = RELEASE + flight;
  const endAt = impactAt + SETTLE;

  const pathAt = (u: number): Point => {
    if (u > 1) return { x: hit.x + end.x * (u - 1) * dist, y: hit.y + end.y * (u - 1) * dist };
    const [a, b, c] = [(1 - u) ** 2, 2 * (1 - u) * u, u * u];
    return { x: a * tip.x + b * ctrl.x + c * hit.x, y: a * tip.y + b * ctrl.y + c * hit.y };
  };
  const angleAt = (u: number) => {
    if (u >= 1) return endAngle;
    const [a, b] = [2 * (1 - u), 2 * u];
    return Math.atan2(a * (ctrl.y - tip.y) + b * (hit.y - ctrl.y), a * (ctrl.x - tip.x) + b * (hit.x - ctrl.x));
  };

  /** The lost arrow, `s` ms after the release: up, then nowhere, then down. */
  const lostAt = (s: number): (Point & { a: number }) | null => {
    if (s < LOST.up) {
      // far enough that its feathers have cleared the top of the picture too
      const d = ((tip.y + L) / -dir.y) * (s / LOST.up);
      return { x: tip.x + dir.x * d, y: tip.y + dir.y * d, a: aim };
    }
    const fall = (s - LOST.up - LOST.away) / LOST.down;
    if (fall < 0) return null;
    return { x: hit.x, y: lerp(-L, hit.y, clamp(fall)), a: endAngle };
  };

  // ---- marks on the target: accuracy arc, distance label
  const marks = el('g', {}, rig.board);
  const arcR = m.board.rimRadius + 5;
  const arcG = el('g', { transform: `rotate(-90 ${cx} ${cy})`, opacity: 0 }, marks);
  el(
    'circle',
    { cx, cy, r: arcR, fill: 'none', stroke: 'var(--ink)', 'stroke-opacity': 0.12, 'stroke-width': 3 },
    arcG,
  );
  const arc = el(
    'circle',
    { cx, cy, r: arcR, fill: 'none', stroke: 'var(--you)', 'stroke-width': 3.6, 'stroke-linecap': 'round' },
    arcG,
  );
  const measured = !shot.perfect && shot.ring !== 'off';
  const gap = el('g', { opacity: 0 }, marks);
  const gapLine = el(
    'path',
    { fill: 'none', stroke: 'var(--ring-mark)', 'stroke-width': 1.4, 'stroke-dasharray': '3 2.5' },
    gap,
  );
  if (measured) {
    const label = el(
      'text',
      {
        x: Math.min(hit.x + 4, (narrow ? 352 : 366) + shift),
        y: hit.y + (hit.y < cy ? -12 : 20),
        'text-anchor': 'middle',
        class: 'offby',
      },
      gap,
    );
    label.textContent = shot.offBy;
  }

  // ---- effects
  const trail = Array.from({ length: 16 }, () =>
    el('line', { 'stroke-linecap': 'round', stroke: '#ff8a6e', opacity: 0 }, rig.fx),
  );
  const rand = rng(7 + Math.round(shot.accuracy));
  let particles: Particle[] = [];
  let history: { x: number; y: number; a: number; t: number }[] = [];

  function burst(b: {
    kind: 'rect' | 'star' | 'dust';
    n: number;
    dir: number;
    spread: number;
    speed: number;
    size: [number, number];
    life: number;
    g: number;
    colors: string[];
    drag?: number;
  }) {
    for (let i = 0; i < b.n; i++) {
      const a = b.dir + (rand() - 0.5) * b.spread;
      const v = b.speed * (0.45 + rand() * 0.75);
      const fill = b.colors[Math.floor(rand() * b.colors.length)] ?? '#ffffff';
      const s = lerp(b.size[0], b.size[1], rand());
      const e =
        b.kind === 'rect'
          ? el('rect', { x: -s, y: -s / 2, width: s * 2, height: s, fill, rx: 0.6 }, rig.fx)
          : b.kind === 'star'
            ? el(
                'path',
                {
                  d: `M0,${-s * 1.6} Q${s * 0.3},${-s * 0.3} ${s * 1.6},0 Q${s * 0.3},${s * 0.3} 0,${s * 1.6} Q${-s * 0.3},${s * 0.3} ${-s * 1.6},0 Q${-s * 0.3},${-s * 0.3} 0,${-s * 1.6}Z`,
                  fill,
                },
                rig.fx,
              )
            : el('circle', { r: s, fill }, rig.fx);
      particles.push({
        e,
        age: 0,
        life: b.life * (0.7 + rand() * 0.6),
        x: hit.x,
        y: hit.y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        rot: rand() * 360,
        vr: (rand() - 0.5) * 900,
        g: b.g,
        drag: b.drag ?? 0.9,
        dust: b.kind === 'dust',
      });
    }
  }
  function ripple(from: number, to: number, life: number, stroke: string, w: number) {
    const e = el('circle', { cx: hit.x, cy: hit.y, r: from, fill: 'none', stroke, 'stroke-width': w }, rig.fx);
    const still = { x: 0, y: 0, vx: 0, vy: 0, rot: 0, vr: 0, g: 0, drag: 1, dust: false };
    particles.push({ e, age: 0, life, ring: { from, to, w }, ...still });
  }
  function impactEffects() {
    const back = Math.atan2(-end.y, -end.x);
    if (inGround) {
      burst({
        kind: 'dust',
        n: 6,
        dir: -Math.PI / 2,
        spread: 2.4,
        speed: 0.07,
        size: [3, 6],
        life: 600,
        g: -0.00003,
        colors: ['#ffffff'],
        drag: 0.94,
      });
      return;
    }
    if (flyBy) return;
    if (shot.perfect) {
      ripple(4, 54, 520, '#f1b52e', 4);
      ripple(2, 80, 760, '#ffffff', 2);
      burst({
        kind: 'rect',
        n: 26,
        dir: -Math.PI / 2,
        spread: Math.PI * 1.9,
        speed: 0.34,
        size: [2.2, 3.8],
        life: 900,
        g: 0.00055,
        colors: CONFETTI,
      });
      burst({
        kind: 'star',
        n: 8,
        dir: back,
        spread: Math.PI * 2,
        speed: 0.22,
        size: [2, 3.4],
        life: 640,
        g: 0.0001,
        colors: SPARK,
      });
      return;
    }
    const f = CHIPS[shot.reaction];
    ripple(3, 18 + 14 * f, 360, '#ffffff', 2.5);
    burst({
      kind: 'rect',
      n: Math.round(11 * f),
      dir: back,
      spread: 1.7,
      speed: 0.2 * f + 0.08,
      size: [1.6, 2.8],
      life: 520,
      g: 0.0007,
      colors: STRAW,
    });
    burst({
      kind: 'dust',
      n: 4,
      dir: back,
      spread: 1.2,
      speed: 0.05,
      size: [3, 5],
      life: 480,
      g: -0.00004,
      colors: ['#ffffff'],
      drag: 0.94,
    });
    if (shot.reaction === 'inner') {
      burst({
        kind: 'star',
        n: 4,
        dir: back,
        spread: 2.4,
        speed: 0.16,
        size: [1.8, 2.6],
        life: 520,
        g: 0.0001,
        colors: SPARK,
      });
    }
  }
  function stepParticles(dt: number) {
    particles = particles.filter((p) => {
      p.age += dt;
      const f = p.age / p.life;
      if (f >= 1) {
        p.e.remove();
        return false;
      }
      if (p.ring) {
        p.e.setAttribute('r', lerp(p.ring.from, p.ring.to, easeOut(f)).toFixed(2));
        p.e.setAttribute('opacity', ((1 - f) * 0.9).toFixed(3));
        p.e.setAttribute('stroke-width', Math.max(0.3, p.ring.w * (1 - f)).toFixed(2));
        return true;
      }
      const slow = p.drag ** (dt / 16);
      p.vy += p.g * dt;
      p.vx *= slow;
      if (p.dust) p.vy *= slow;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += (p.vr * dt) / 1000;
      const size = p.dust ? 1 + f * 1.4 : 1 - 0.4 * f;
      p.e.setAttribute(
        'transform',
        `translate(${p.x.toFixed(1)},${p.y.toFixed(1)}) rotate(${p.rot.toFixed(0)}) scale(${size.toFixed(2)})`,
      );
      p.e.setAttribute('opacity', (p.dust ? 0.5 * (1 - f) : clamp((1 - f) * 2)).toFixed(3));
      return true;
    });
  }
  function clearEffects() {
    for (const p of particles) p.e.remove();
    particles = [];
    history = [];
    for (const l of trail) l.setAttribute('opacity', '0');
  }

  // ---- one frame
  let still = o.still;
  let t = 0;

  function momentAt(): Moment {
    const sinceRelease = t >= RELEASE ? t - RELEASE : -1;
    const sinceImpact = t >= impactAt ? t - impactAt : -1;
    const twang = Math.exp(-sinceRelease / 70) * Math.cos(sinceRelease / 13);
    let phase: Moment['phase'] = 'react';
    let draw = 0;
    let wobble = 0;
    if (t < READY) phase = 'ready';
    else if (t < READY + DRAW) {
      phase = 'draw';
      draw = easeInOut((t - READY) / DRAW);
    } else if (t < RELEASE) {
      phase = 'hold';
      draw = 1;
      wobble = 0.1 * Math.sin(t / 17) * clamp((t - READY - DRAW) / 60);
    } else {
      wobble = twang;
      if (t < impactAt) phase = 'flight';
    }
    const held = poser.gripAt(aim, draw);
    const nock = { x: held.x + nockX(draw) * dir.x, y: held.y + nockX(draw) * dir.y };
    return {
      t,
      phase,
      reaction: shot.reaction,
      draw,
      wobble,
      aim,
      nock,
      // he looks where the arrow is going, and this one is going up
      hit: lost && phase !== 'react' ? { x: hit.x, y: 0 } : hit,
      sinceRelease,
      sinceImpact,
      reduced: still,
    };
  }

  function render() {
    const c = momentAt();
    const s = c.sinceImpact;
    // he raises the bow from wherever he was waiting
    const sinceGone = c.sinceRelease - LOST.up;
    const now = lost && sinceGone >= 0 ? poser.lostArrow(c, sinceGone) : pose(c);
    const p = !still && t < READY ? blend(start, now, easeInOut(t / READY)) : now;
    show(p);

    // the target shudders on impact
    let shake = '';
    if (s >= 0 && !still && !flyBy && !inGround) {
      const amp = SHAKE[shot.reaction];
      const rot = amp * Math.exp(-s / 150) * Math.sin(s / 17);
      const dx = amp * 0.35 * Math.exp(-s / 120) * Math.cos(s / 17);
      shake = `translate(${dx.toFixed(2)},0) rotate(${rot.toFixed(2)} ${cx} ${cy + R * 1.2})`;
    }
    rig.board.setAttribute('transform', shake);

    // arrow: on the string, in the air, or stuck
    const inTarget = c.phase === 'react' && !flyBy && !inGround;
    rig.setStuck(inTarget, endAngle / D2R);
    rig.setHole(inTarget ? hit : null);
    rig.setBuried(lost && c.phase === 'react' ? hit.y : null);
    const lostNow = lost && c.phase === 'flight' ? lostAt(c.sinceRelease) : null;
    const gone = (c.phase === 'react' && flyBy) || (lost && c.phase === 'flight' && !lostNow);
    rig.arrow.setAttribute('opacity', gone ? '0' : '1');
    if (lost && c.phase === 'flight') {
      if (lostNow) {
        rig.arrow.setAttribute(
          'transform',
          `translate(${lostNow.x.toFixed(2)},${lostNow.y.toFixed(2)}) rotate(${(lostNow.a / D2R).toFixed(2)})`,
        );
        history.push({ ...lostNow, t });
      }
    } else if (c.phase === 'flight') {
      const x = c.sinceRelease / flight;
      const u = (1 - (1 - x) ** 1.7) * past;
      const at = pathAt(u);
      const a = angleAt(u) + (still ? 0 : 0.035 * Math.sin(c.sinceRelease / 18) * (1 - x));
      rig.arrow.setAttribute(
        'transform',
        `translate(${at.x.toFixed(2)},${at.y.toFixed(2)}) rotate(${(a / D2R).toFixed(2)})`,
      );
      history.push({ ...at, a, t });
    } else if (c.phase === 'react') {
      const sunk = lost ? LOST.sunk : 0;
      const sink = lerp(1, inGround && !lost ? 0.8 : 1, easeOut(still ? 1 : clamp(s / 110)));
      const quiver = still ? 0 : 7 * Math.exp(-s / 90) * Math.sin(s / 11);
      rig.arrow.setAttribute(
        'transform',
        `${inGround ? '' : shake} translate(${(hit.x + sunk * Math.cos(endAngle)).toFixed(2)},${(hit.y + sunk * Math.sin(endAngle)).toFixed(2)}) rotate(${(endAngle / D2R + quiver).toFixed(2)}) scale(${sink.toFixed(3)},1)`,
      );
    } else {
      const lx = nockX(p.bow.draw) + L;
      const a = p.bow.rot * D2R;
      rig.arrow.setAttribute(
        'transform',
        `translate(${(p.bow.x + lx * Math.cos(a)).toFixed(2)},${(p.bow.y + lx * Math.sin(a)).toFixed(2)}) rotate(${p.bow.rot.toFixed(2)})`,
      );
    }

    history = history.filter((h) => h.t >= t - TRAIL_MS);
    trail.forEach((line, i) => {
      const a = history[i];
      const b = history[i + 1];
      if (still || !a || !b || c.phase !== 'flight') {
        line.setAttribute('opacity', '0');
        return;
      }
      const tail = (h: typeof a) => [h.x - Math.cos(h.a) * L * 0.9, h.y - Math.sin(h.a) * L * 0.9] as const;
      const [x1, y1] = tail(a);
      const [x2, y2] = tail(b);
      const fresh = 1 - (t - a.t) / TRAIL_MS;
      for (const [n, v] of Object.entries({ x1, y1, x2, y2 })) line.setAttribute(n, v.toFixed(2));
      line.setAttribute('stroke-width', lerp(0.6, 5, fresh).toFixed(2));
      line.setAttribute('opacity', (fresh * 0.55).toFixed(3));
    });

    // the bird leaves when the arrow comes
    const flown = clamp((c.sinceRelease - BIRD_LEAVES) / 700);
    rig.setBird(flown, 1 + (Math.floor(t / 55) % 4), birdIdle(birdClock(), still));

    // marks draw themselves in after the hit
    if (s >= 0) {
      const sweep = still ? 1 : easeOut(clamp((s - 140) / 760));
      const around = 2 * Math.PI * arcR;
      arcG.setAttribute('opacity', lost ? '0' : '1');
      arc.setAttribute('stroke-dasharray', `${((around * shot.accuracy * sweep) / 100).toFixed(1)} 900`);
      if (measured) {
        const g = still ? 1 : easeOut(clamp((s - 200) / 260));
        gapLine.setAttribute('d', `M${cx},${cy} L${lerp(cx, hit.x, g).toFixed(1)},${lerp(cy, hit.y, g).toFixed(1)}`);
        gap.setAttribute('opacity', clamp(g * 1.4).toFixed(2));
      }
    }
  }

  // ---- clock
  const cues: [number, ShotCue][] = [
    [READY, 'draw'],
    [RELEASE, 'release'],
    [RELEASE + BIRD_LEAVES, 'bird'],
  ];
  if (lost) cues.push([RELEASE + LOST.up + LOST.away, 'fall']);
  let landed = false;
  let settled = false;
  let alive = true;

  function land() {
    if (landed) return;
    landed = true;
    if (!still) impactEffects();
    if (!o.still) o.onCue?.('impact'); // a skipped shot still lands, and is still heard to
    o.onImpact();
  }
  function settle() {
    if (settled) return;
    settled = true;
    clearTimeout(deadline);
    clearEffects();
    o.onSettled();
  }
  /** Straight to the settled picture, with no effects left in the air. */
  function finish() {
    if (!alive || settled) return;
    clearEffects();
    still = true;
    t = endAt;
    render();
    land();
    settle();
  }

  // If the browser stops drawing (a hidden tab, a stalled phone), the result still arrives on time.
  const deadline = setTimeout(finish, endAt + GRACE);
  if (still) finish();
  else render();

  return {
    get settled() {
      return settled;
    },
    step(dt) {
      const before = t;
      t = Math.min(endAt, t + dt);
      // never step over the landing in one frame: the hit itself is always drawn
      if (before < impactAt && t > impactAt + 20) t = impactAt;
      stepParticles(dt);
      render();
      for (const [at, cue] of cues) if (before < at && t >= at) o.onCue?.(cue);
      if (t >= impactAt) land();
      if (t >= endAt) settle();
    },
    finish,
    destroy() {
      alive = false;
      clearTimeout(deadline);
      rig.setBuried(null);
      clearEffects();
      marks.remove();
      for (const l of trail) l.remove();
    },
  };
}
