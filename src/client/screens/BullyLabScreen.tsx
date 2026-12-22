import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Shot } from '../../domain/placement';
import { sceneWidthFor } from '../components/ShotScene';
import { applyTheme } from '../components/settings';
import { STAGES, type Stage } from '../shot/impatience';
import { loadShot, type ShotModule, shotIfReady } from '../shot/loader';
import type { Scene } from '../shot/scene';
import { layoutFor } from '../shot/sceneLayout';

/**
 * Bully's restlessness lab, at #bully-lab.
 *
 * The three gestures he makes while a question runs down -- loosen a shoulder, scrape the dirt,
 * glance your way -- are a few pixels of motion each, so judging them means seeing them at the size
 * players see, a gesture at a time, with the clock under your hand. This page builds the real scene
 * (the same `createScene` the game calls), gives it a countdown it can scrub, and drives the
 * impatience controller directly. Nothing here is a second implementation of anything: a button
 * either calls the controller or the scene, or it says plainly what it does instead.
 *
 * The debug overlay reads the scene's own DOM rather than asking it for joints, because the scene
 * does not hand them out. It is a second <svg> laid over the first with the same viewBox, so it can
 * never disturb what it is measuring. The game never renders this screen.
 */

/** The whole countdown the full-escalation run plays through, as a real question's would be. */
const COUNTDOWN_MS = 30000;

type Theme = 'day' | 'night';
type Viewport = 'desktop' | 'phone';
type Size = 'large' | 'prod' | 'zoom2' | 'zoom3';
type Side = 'near' | 'far';

/** The stage in CSS pixels, as the real page lays it out: desktop fills 720 at 560:302, a phone is 375 wide at 400:302. */
const PROD = { desktop: { w: 720, h: 388 }, phone: { w: 375, h: 283 } };

/** Something to shoot: a plain gold-ring hit, so an interrupted gesture has a real shot to be interrupted by. */
const SAMPLE_SHOT: Shot = {
  accuracy: 0.9,
  ring: 'gold',
  perfect: false,
  reaction: 'inner',
  caption: 'Lab shot',
  x: 0.1,
  y: -0.1,
  high: true,
  offBy: 'a little high',
  crowdRadius: null,
  crowd: 'level',
};

interface Point {
  x: number;
  y: number;
}
interface Probe {
  stage: Stage | null;
  t: number;
  seen: Stage[];
  elapsedMs: number;
  running: boolean;
  fps: number;
  dustBack: number;
  dustFront: number;
  joints: { name: string; at: Point }[];
  boxes: { name: string; x: number; y: number; w: number; h: number }[];
  ground: number | null;
  order: string[];
}
const EMPTY: Probe = {
  stage: null,
  t: 0,
  seen: [],
  elapsedMs: 0,
  running: false,
  fps: 0,
  dustBack: 0,
  dustFront: 0,
  joints: [],
  boxes: [],
  ground: null,
  order: [],
};

/** The leg pieces the overlay marks, found by the file name of the picture inside, since the wrappers carry no name. */
const LEG_PIECES = [
  'leg_near_thigh',
  'leg_near_shank',
  'leg_near_hoof',
  'leg_far_thigh',
  'leg_far_shank',
  'leg_far_hoof',
];
/** The whole planted legs, which stand in for the pieces at rest. Their bottom edge is where the hoof rests. */
const PLANTED = ['leg_front', 'leg_back'];

const fileOf = (href: string | null) =>
  (href ?? '')
    .split('/')
    .pop()
    ?.replace(/[-.][A-Za-z0-9_]{6,}(?=\.\w+$)/, '')
    .replace(/\.\w+$/, '') ?? '';

const imageIn = (svg: Element, name: string): SVGImageElement | null =>
  svg.querySelector<SVGImageElement>(`image[href*="${name}"]`);

/** Everything the overlay shows, read from the scene's DOM at this instant. */
function measure(svg: SVGSVGElement, lastGround: number | null) {
  const to = svg.getScreenCTM()?.inverse() ?? null;
  const joints: Probe['joints'] = [];
  const boxes: Probe['boxes'] = [];
  let ground = lastGround;
  if (to) {
    const toSvg = (x: number, y: number): Point => {
      const p = new DOMPoint(x, y).matrixTransform(to);
      return { x: p.x, y: p.y };
    };
    for (const name of LEG_PIECES) {
      const parent = imageIn(svg, name)?.parentElement;
      const wrap = parent instanceof SVGGraphicsElement ? parent : null;
      const m = wrap?.getScreenCTM();
      const r = wrap?.firstElementChild?.getBoundingClientRect();
      // a hidden form has no box, which is how to tell which of the two a leg is drawn in
      if (!wrap || !m || !r || r.width === 0) continue;
      joints.push({ name, at: toSvg(m.e, m.f) });
      const a = toSvg(r.left, r.top);
      const b = toSvg(r.right, r.bottom);
      boxes.push({ name, x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y });
    }
    let bottom: number | null = null;
    for (const name of PLANTED) {
      const r = imageIn(svg, name)?.getBoundingClientRect();
      if (r && r.width > 0) bottom = Math.max(bottom ?? -Infinity, toSvg(r.left, r.bottom).y);
    }
    // only the planted form is a fair ground: a lifted hoof's own bottom edge is not
    if (bottom !== null) ground = bottom;
  }
  return { joints, boxes, ground };
}

/** The draw order as the DOM has it, outermost layers first, then what sits inside the body layer. */
function zOrder(svg: SVGSVGElement): string[] {
  const out: string[] = [];
  const root = svg.firstElementChild;
  if (!root) return out;
  const label = (e: Element) => {
    const own = [...e.children].find((c) => c.tagName === 'image');
    if (own) return fileOf(own.getAttribute('href'));
    return e.getAttribute('data-layer') ?? 'group';
  };
  out.push('layers, back to front:');
  for (const c of root.children) {
    const hide = c.getAttribute('display') === 'none' ? ' (hidden)' : '';
    out.push(`  ${c.getAttribute('data-layer') ?? c.tagName}${hide}`);
  }
  const body = root.querySelector('[data-layer="body"]');
  if (body) {
    out.push('inside body, back to front:');
    const walk = (e: Element, depth: number) => {
      for (const c of e.children) {
        if (c.tagName !== 'g') continue;
        const hide = c.getAttribute('display') === 'none' ? ' (hidden)' : '';
        const hasImage = [...c.children].some((k) => k.tagName === 'image');
        if (hasImage || depth > 0) out.push(`${'  '.repeat(depth + 1)}${label(c)}${hide}`);
        if (!hasImage) walk(c, depth + 1);
      }
    };
    walk(body, 0);
  }
  return out;
}

export function BullyLabScreen() {
  const [mod, setMod] = useState<ShotModule | null>(() => shotIfReady('day') ?? null);
  const [theme, setTheme] = useState<Theme>('day');
  const [viewport, setViewport] = useState<Viewport>('desktop');
  const [size, setSize] = useState<Size>('large');
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [reduced, setReduced] = useState(false);
  const [grit, setGrit] = useState(false);
  const [side, setSide] = useState<Side>('near');
  const [debug, setDebug] = useState(true);
  /** Which glance plays: the shipped pupil slide, or the head turn now under review. */
  const [turnHead, setTurnHead] = useState(true);
  /** The near ear cut off the head so it can flick. Judged apart from the glance. */
  const [earSplit, setEarSplit] = useState(true);
  const [built, setBuilt] = useState(0);
  const [probe, setProbe] = useState<Probe>(EMPTY);
  const [shotState, setShotState] = useState('');
  const [avail, setAvail] = useState(960);

  const svg = useRef<SVGSVGElement>(null);
  const holder = useRef<HTMLDivElement>(null);
  const scene = useRef<Scene | null>(null);
  /** The countdown the scene reads. The lab, not the scene, moves it. */
  const clock = useRef({ elapsedMs: 0, totalMs: COUNTDOWN_MS, running: false, sinceAimMs: 1500, swagger: 0 });
  /** The time scale the scene is on, for advancing the clock in step with it. */
  const scale = useRef(1);
  /** Stages seen playing since the last reset. The controller does not publish what it has spent, so this is what was watched. */
  const seen = useRef(new Set<Stage>());
  const lastGround = useRef<number | null>(null);
  const lastGesture = useRef<(() => void) | null>(null);

  // ---- art
  useEffect(() => {
    let open = true;
    loadShot(theme).then(
      (m) => {
        if (!open) return;
        setMod(m);
        scene.current?.setTheme(theme);
      },
      () => undefined,
    );
    return () => {
      open = false;
    };
  }, [theme]);
  // the lab's day and night is the game's own, as the bird lab's is
  useEffect(() => {
    applyTheme(theme === 'night' ? 'dark' : 'light');
    return () => applyTheme('auto');
  }, [theme]);

  // ---- size
  useLayoutEffect(() => {
    const box = holder.current;
    if (!box || typeof ResizeObserver !== 'function') return;
    const watch = new ResizeObserver(() => setAvail(Math.max(320, Math.floor(box.getBoundingClientRect().width))));
    watch.observe(box);
    return () => watch.disconnect();
  }, []);

  const narrow = viewport === 'phone';
  const px = (() => {
    if (size === 'large') {
      const aspect = narrow ? 302 / 400 : 302 / 560;
      const w = Math.min(avail, 1500);
      return { w, h: Math.round(w * aspect) };
    }
    const z = size === 'zoom2' ? 2 : size === 'zoom3' ? 3 : 1;
    return { w: PROD[viewport].w * z, h: PROD[viewport].h * z };
  })();
  const units = sceneWidthFor(px.w, px.h);
  const x0 = layoutFor(units).x0;

  // ---- the scene
  useLayoutEffect(() => {
    const el = svg.current;
    if (!mod || !el) return;
    const drawable = shotIfReady(theme) ? theme : theme === 'day' ? 'night' : 'day';
    const s = mod.createScene(el, {
      theme: drawable,
      narrow,
      reduced,
      width: units,
      clock: () => ({ ...clock.current }),
    });
    scene.current = s;
    seen.current.clear();
    setBuilt((n) => n + 1);
    return () => {
      scene.current = null;
      s.destroy();
    };
    // theme and reduced are applied live below; only the shape of the scene rebuilds it
  }, [mod, narrow, units]);

  // settings that survive a rebuild: set on every new scene and whenever they change
  useEffect(() => {
    const s = scene.current;
    if (!s) return;
    scale.current = playing ? speed : 0;
    s.setTimeScale(scale.current);
    s.setReduced(reduced);
    // setSide clears the grit, so it goes first
    s.impatience.setSide(side);
    s.impatience.setGrit(grit);
    // Changing theme, viewport or size rebuilds the scene, and the new one starts on the glance
    // the game ships. Re-assert the lab's choice or the checkbox quietly stops meaning anything.
    s.impatience.setGlance(turnHead ? 'turn' : 'pupil');
    s.setEarSplit(earSplit);
  }, [built, playing, speed, reduced, side, grit, turnHead, earSplit]);

  // ---- the frame loop: the lab clock, and a reading of everything on show
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let frames = 0;
    let since = last;
    let fps = 0;
    let shown = 0;
    let order: string[] = [];
    let orderAt = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      // the scene's own rule: real time, with a long gap counting as one step
      const dt = Math.min(100, Math.max(0, now - last)) * scale.current;
      last = now;
      const c = clock.current;
      if (c.running) {
        c.elapsedMs = Math.min(c.totalMs, c.elapsedMs + dt);
        if (c.elapsedMs >= c.totalMs) c.running = false;
      }
      frames++;
      if (now - since >= 500) {
        fps = Math.round((frames * 1000) / (now - since));
        frames = 0;
        since = now;
      }
      const s = scene.current;
      const el = svg.current;
      if (!s || !el) return;
      const active = s.impatience.active;
      if (active) seen.current.add(active);
      // a lifted hoof moves every frame, so with the overlay up the reading does too; otherwise it is a calm ten a second
      if (!debug && now - shown < 100) return;
      shown = now;
      if (debug && now - orderAt > 400) {
        order = zOrder(el);
        orderAt = now;
      }
      const m = debug ? measure(el, lastGround.current) : { joints: [], boxes: [], ground: lastGround.current };
      lastGround.current = m.ground;
      setProbe({
        stage: active,
        t: s.impatience.t,
        seen: STAGES.filter((k) => seen.current.has(k)),
        elapsedMs: c.elapsedMs,
        running: c.running,
        fps,
        dustBack: el.querySelector('[data-layer="dustBack"]')?.querySelectorAll('*').length ?? 0,
        dustFront: el.querySelector('[data-layer="dustFront"]')?.querySelectorAll('*').length ?? 0,
        joints: m.joints,
        boxes: m.boxes,
        ground: m.ground,
        order,
      });
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [debug]);

  // ---- controls
  /** Runs a gesture and remembers it, so Replay can do it again. */
  const gesture = useCallback((fn: (s: Scene) => void) => {
    const go = () => {
      const s = scene.current;
      if (!s) return;
      fn(s);
      // a frozen scene draws nothing by itself: one zero-length step shows the first frame
      s.step(0);
    };
    lastGesture.current = go;
    go();
  }, []);
  const forceSide = (stage: Stage, to?: Side) => {
    if (to) setSide(to);
    gesture((s) => {
      if (to) {
        s.impatience.setSide(to);
        s.impatience.setGrit(grit);
      }
      s.impatience.force(stage);
    });
  };
  /** Starts the real schedule: forget what was spent, then let the lab clock run the whole countdown. */
  const escalate = () => {
    const run = () => {
      const s = scene.current;
      if (!s) return;
      s.impatience.reset();
      seen.current.clear();
      clock.current = { ...clock.current, elapsedMs: 0, totalMs: COUNTDOWN_MS, running: true };
      setPlaying(true);
    };
    lastGesture.current = run;
    run();
  };
  const lockIn = () => {
    scene.current?.impatience.cancel();
    clock.current.running = false;
  };
  const interrupt = () => {
    const s = scene.current;
    if (!s) return;
    clock.current.running = false;
    setShotState('shooting');
    s.shoot({
      shot: SAMPLE_SHOT,
      still: reduced,
      onImpact: () => setShotState('landed'),
      onSettled: () => setShotState('settled'),
    });
  };
  const newQuestion = () => {
    const s = scene.current;
    if (!s) return;
    // wait() is what the game calls for a fresh question: it resets the controller and stands him by the target again
    s.wait();
    s.impatience.reset();
    seen.current.clear();
    clock.current = { ...clock.current, elapsedMs: 0, totalMs: COUNTDOWN_MS, running: false };
    setShotState('');
  };
  const step = (ms: number) => {
    setPlaying(false);
    scale.current = 0;
    scene.current?.setTimeScale(0);
    if (clock.current.running) clock.current.elapsedMs = Math.min(clock.current.totalMs, clock.current.elapsedMs + ms);
    scene.current?.step(ms);
  };
  const scrub = (ms: number) => {
    clock.current.elapsedMs = ms;
    scene.current?.step(0);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.key === ' ') {
        e.preventDefault();
        setPlaying((p) => !p);
      }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);

  const box = `${x0.toFixed(2)} 4 ${units} 302`;
  const spentList = probe.seen.length ? probe.seen.join(', ') : 'none yet';

  return (
    <div class="bully-lab" data-theme={theme}>
      <header>
        <h1>Bully — restlessness lab</h1>
        <p>
          The real scene, a countdown you can scrub, and the impatience controller under your hand. Space plays and
          pauses. Nothing here runs in the game.
        </p>
      </header>

      <div class="lab-main">
        <aside class="lab-pick">
          <section>
            <h2>Gestures</h2>
            <button type="button" onClick={() => forceSide('shoulders')}>
              Shoulders
            </button>
            <button type="button" onClick={() => forceSide('scrape', 'near')}>
              Scrape (near leg)
            </button>
            <button type="button" onClick={() => forceSide('scrape', 'far')}>
              Scrape (far leg)
            </button>
            <button type="button" onClick={() => forceSide('glance')}>
              Glance
            </button>
            <button
              type="button"
              title="There is no separate blink gesture: the glance carries the blinks, so this plays the glance."
              onClick={() => forceSide('glance')}
            >
              Blinks (plays the glance)
            </button>
            <button
              type="button"
              title="The dust is thrown by the hoof's bite in the scrape, so it cannot be raised without the scrape."
              onClick={() => forceSide('scrape')}
            >
              Dust (plays the scrape)
            </button>
            <button type="button" class="strong" onClick={escalate}>
              Full escalation (30 s clock)
            </button>
            <p class="lab-note">
              Blinks live inside the glance, and dust is tied to the scrape's ground contact, so neither can be raised
              alone. Their buttons play the gesture that holds them. Scrape leaves the side where it was unless a side
              is named.
            </p>
          </section>
          <section>
            <h2>Interrupts</h2>
            <button type="button" onClick={lockIn}>
              Lock in (cancel)
            </button>
            <button type="button" onClick={interrupt}>
              Interrupt with a shot
            </button>
            <button type="button" onClick={newQuestion}>
              New question (reset)
            </button>
            {shotState && <p class="lab-note">Shot: {shotState}. New question brings him back.</p>}
          </section>
        </aside>

        <div class="lab-stage-wrap" ref={holder}>
          <div class="lab-scroll">
            <div class="lab-stage" data-theme={theme} style={{ width: `${px.w}px`, height: `${px.h}px` }}>
              <svg
                ref={svg}
                class="lab-scene"
                viewBox={box}
                preserveAspectRatio="xMidYMax slice"
                role="img"
                aria-label="Bully the bull, waiting"
              >
                <title>Bully the bull, waiting</title>
              </svg>
              {debug && (
                <svg
                  class="lab-overlay"
                  viewBox={box}
                  preserveAspectRatio="xMidYMax slice"
                  aria-hidden="true"
                  focusable="false"
                >
                  {/* marks are in stage units, so they are sized against the pixels they will be drawn at */}
                  {probe.ground !== null && (
                    <line
                      x1={x0}
                      x2={x0 + units}
                      y1={probe.ground}
                      y2={probe.ground}
                      stroke="#e5484d"
                      stroke-width={(px.h / 302) ** -1}
                      stroke-dasharray="4 3"
                    />
                  )}
                  {probe.boxes.map((b) => (
                    <rect
                      key={b.name}
                      x={b.x}
                      y={b.y}
                      width={b.w}
                      height={b.h}
                      fill="none"
                      stroke="#3b82f6"
                      stroke-width={(px.h / 302) ** -1}
                      opacity={0.7}
                    />
                  ))}
                  {probe.joints.map((j) => (
                    <circle key={j.name} cx={j.at.x} cy={j.at.y} r={3 / (px.h / 302)} fill="#f5a623" stroke="#000" />
                  ))}
                </svg>
              )}
            </div>
          </div>

          <div class="lab-transport">
            <button type="button" onClick={() => setPlaying((p) => !p)}>
              {playing ? '❚❚ Pause' : '▶ Play'}
            </button>
            {[1, 0.5, 0.25, 0.1].map((v) => (
              <button type="button" key={v} class={speed === v ? 'on' : ''} onClick={() => setSpeed(v)}>
                {v}×
              </button>
            ))}
            <button type="button" onClick={() => step(16)}>
              Step 16 ms
            </button>
            <button type="button" onClick={() => step(100)}>
              Step 100 ms
            </button>
            <button type="button" onClick={() => lastGesture.current?.()}>
              ⟲ Replay last gesture
            </button>
          </div>

          <div class="lab-transport">
            <label>
              Countdown
              <input
                type="range"
                min={0}
                max={COUNTDOWN_MS}
                step={100}
                value={Math.round(probe.elapsedMs)}
                onInput={(e) => scrub(Number(e.currentTarget.value))}
              />
            </label>
            <label>
              <input
                type="checkbox"
                checked={probe.running}
                onChange={(e) => {
                  clock.current.running = e.currentTarget.checked;
                }}
              />
              Clock runs
            </label>
            <output>
              {(probe.elapsedMs / 1000).toFixed(1)} / {(COUNTDOWN_MS / 1000).toFixed(0)} s
            </output>
          </div>

          <div class="lab-toggles">
            <label>
              Theme
              <select value={theme} onChange={(e) => setTheme(e.currentTarget.value as Theme)}>
                <option value="day">Day</option>
                <option value="night">Night</option>
              </select>
            </label>
            <label>
              Viewport
              <select value={viewport} onChange={(e) => setViewport(e.currentTarget.value as Viewport)}>
                <option value="desktop">Desktop</option>
                <option value="phone">Phone (narrow)</option>
              </select>
            </label>
            <label>
              Size
              <select value={size} onChange={(e) => setSize(e.currentTarget.value as Size)}>
                <option value="large">Large (fill the panel)</option>
                <option value="prod">Production scale ({PROD[viewport].w}px)</option>
                <option value="zoom2">Production ×2</option>
                <option value="zoom3">Production ×3</option>
              </select>
            </label>
            <label>
              <input type="checkbox" checked={reduced} onChange={(e) => setReduced(e.currentTarget.checked)} />
              Reduced motion
            </label>
            <label>
              <input type="checkbox" checked={grit} onChange={(e) => setGrit(e.currentTarget.checked)} />
              Foreground grit
            </label>
            <label>
              <input type="checkbox" checked={debug} onChange={(e) => setDebug(e.currentTarget.checked)} />
              Debug overlay
            </label>
            <label>
              <input type="checkbox" checked={turnHead} onChange={(e) => setTurnHead(e.currentTarget.checked)} />
              Real head turn
            </label>
            <label>
              <input type="checkbox" checked={earSplit} onChange={(e) => setEarSplit(e.currentTarget.checked)} />
              Split near ear
            </label>
          </div>
          {reduced && <p class="lab-note">Reduced motion is on: the game draws no gestures then, so none will play.</p>}
          <p class="lab-note">
            {turnHead
              ? 'Glance plays the real turn: baseline, 25 degrees, front, hold, and back. The game still ships the pupil slide.'
              : 'Glance plays the shipped pupil slide. Tick "Real head turn" for the new head art.'}
          </p>
        </div>

        <aside class="lab-edit">
          <h2>Readout</h2>
          <dl>
            <dt>Stage playing</dt>
            <dd>{probe.stage ?? '—'}</dd>
            <dt>Into it</dt>
            <dd>{Math.round(probe.t)} ms</dd>
            <dt>Played since reset</dt>
            <dd>{spentList}</dd>
            <dt>Lab clock</dt>
            <dd>
              {Math.round(probe.elapsedMs)} / {COUNTDOWN_MS} ms {probe.running ? '(running)' : '(held)'}
            </dd>
            <dt>FPS</dt>
            <dd>{probe.fps}</dd>
            <dt>Dust nodes</dt>
            <dd>
              {probe.dustBack} behind · {probe.dustFront} front
            </dd>
            <dt>Scene</dt>
            <dd>
              {units} units in {px.w}×{px.h}px
            </dd>
          </dl>
          <p class="lab-note">
            "Played since reset" is what this page has watched play. The controller does not publish what it has spent.
          </p>
          {debug && (
            <>
              <h2>Legs (from the DOM)</h2>
              <ul class="lab-legs">
                {probe.joints.map((j) => (
                  <li key={j.name}>
                    {j.name}: {j.at.x.toFixed(1)}, {j.at.y.toFixed(1)}
                  </li>
                ))}
              </ul>
              <p class="lab-note">
                Red line: bottom of the planted leg sprite (a shade below the painted sole), held while a leg is lifted.
                Amber dots: each piece's pivot. Blue: each piece's box.
              </p>
              <h2>Draw order (from the DOM)</h2>
              <pre class="lab-order">{probe.order.join('\n')}</pre>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
