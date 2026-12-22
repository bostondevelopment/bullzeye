import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { applyTheme } from '../components/settings';
import { urlOf as artUrl } from '../shot/assets';
import { CALIBRATION_VERSION, FRAMES, type Frame, type Side, sizeOf, YAWS, type Yaw } from '../shot/bird9/frames';
import {
  airTurnPlan,
  blinkPlan,
  chirpPlan,
  flightLoopPlan,
  framesOf,
  landingPlan,
  lookPlan,
  type Plan,
  perchedPlan,
  perchTurnPlan,
  sample,
  takeoffPlan,
} from '../shot/bird9/motion';
import { allReady, ready, stats, urlOf, warm } from '../shot/bird9/sprites';

/**
 * The bird's motion lab, at #bird-lab.
 *
 * It exists because the V9 drop arrived as 87 separately painted PNGs whose own QA says their
 * anchors are "candidates ... estimated from bounds and must be adjusted by inspecting actual
 * anatomical contact". That inspection has to happen somewhere, against the real rim, at the size
 * the game draws, in both themes -- and it cannot happen by playing the game, because most of
 * these poses only show for a tenth of a second.
 *
 * So: every sequence on demand, a frame at a time if wanted, with the toe and chest anchors drawn
 * and the rim drawn where the game really puts it. Corrections made here export as the same
 * `bird9.calibration.json` the build script seeds, so a correction is a file in the repo rather
 * than something in one browser's storage. The game never renders this screen.
 */

/** The board, as the rig has it: centre and outer rim in stage units. */
const BOARD = { x: 292, y: 150, rim: 98 };
/** The toes' default home: the top of the rim, dead centre. */
const PERCH = { x: BOARD.x, y: BOARD.y - BOARD.rim };
/** Where the bird the game ships today puts its feet, for comparison. */
const LEGACY_FEET = { x: 292, y: 71 };

type Theme = 'day' | 'night';
type Viewport = 'desktop' | 'mobile';

interface Choice {
  id: string;
  label: string;
  group: string;
  make: (perch: { x: number; y: number }) => Plan;
}

function choices(): Choice[] {
  const sides: Side[] = ['right', 'left'];
  const out: Choice[] = [];
  for (const s of sides) {
    out.push({ id: `perched-${s}`, label: `Perched ${s}`, group: 'Perch', make: (p) => perchedPlan(s, p) });
    out.push({ id: `blink-${s}`, label: `Blink ${s}`, group: 'Perch', make: (p) => blinkPlan(s, p) });
    out.push({ id: `chirp-${s}`, label: `Chirp ${s}`, group: 'Perch', make: (p) => chirpPlan(s, p) });
    out.push({ id: `look-${s}`, label: `Head look ${s}`, group: 'Perch', make: (p) => lookPlan(s, p) });
  }
  for (const via of ['front', 'rear'] as const) {
    out.push({
      id: `perchturn-r-l-${via}`,
      label: `Perch turn right→left (${via})`,
      group: 'Perch',
      make: (p) => perchTurnPlan('right', 'left', via, p),
    });
    out.push({
      id: `perchturn-l-r-${via}`,
      label: `Perch turn left→right (${via})`,
      group: 'Perch',
      make: (p) => perchTurnPlan('left', 'right', via, p),
    });
  }
  for (const s of sides) {
    out.push({ id: `takeoff-${s}`, label: `Launch ${s}`, group: 'Takeoff', make: (p) => takeoffPlan(s, p) });
    out.push({ id: `landing-${s}`, label: `Touchdown ${s}`, group: 'Landing', make: (p) => landingPlan(s, p) });
  }
  for (const [from, to] of [
    ['right', 'left'],
    ['left', 'right'],
  ] as [Side, Side][]) {
    for (const via of ['front', 'rear'] as const) {
      out.push({
        id: `airturn-${from}-${to}-${via}`,
        label: `Air reversal ${from}→${to} (${via})`,
        group: 'Reversal',
        make: (p) => airTurnPlan(from, to, via, p),
      });
    }
  }
  for (const y of YAWS) {
    out.push({
      id: `flight-${y}`,
      label: `Flight loop ${String(y).padStart(3, '0')}°`,
      group: 'Flight',
      make: (p) => flightLoopPlan(y as Yaw, p),
    });
  }
  return out;
}

const CHOICES = choices();

export function BirdLabScreen() {
  const [choiceId, setChoiceId] = useState(CHOICES[0]?.id ?? '');
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [tMs, setTMs] = useState(0);
  const [theme, setTheme] = useState<Theme>('day');
  const [viewport, setViewport] = useState<Viewport>('desktop');
  const [anchors, setAnchors] = useState(true);
  const [showTarget, setShowTarget] = useState(true);
  const [zoom, setZoom] = useState(3);
  const [perch, setPerch] = useState(PERCH);
  const [edits, setEdits] = useState<Record<string, Partial<Frame> & { locked?: true }>>({});
  /** Bumped when a fetch finishes, purely to repaint the counts below. */
  const [loaded, setLoaded] = useState(0);

  const choice = CHOICES.find((c) => c.id === choiceId) ?? (CHOICES[0] as Choice);
  const plan = useMemo(() => choice.make(perch), [choice, perch]);
  const keys = useMemo(() => framesOf(plan), [plan]);
  const have = allReady(keys);

  // fetch what this sequence needs, and nothing else, so the lab shows the real loading behaviour
  useEffect(() => {
    let live = true;
    warm(keys).then(() => live && setLoaded((n) => n + 1));
    return () => {
      live = false;
    };
  }, [keys]);

  // the clock
  const raf = useRef(0);
  const last = useRef(0);
  useEffect(() => {
    if (!playing) return;
    last.current = performance.now();
    const tick = (now: number) => {
      const dt = now - last.current;
      last.current = now;
      setTMs((t) => (t + dt * speed) % Math.max(1, plan.ms));
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [playing, speed, plan.ms]);

  // restart when the sequence changes
  useEffect(() => setTMs(0), [choiceId]);

  const at = have ? sample(plan, tMs) : null;
  const live = at ? applyEdit(at, edits) : null;

  const step = useCallback(
    (dir: number) => {
      setPlaying(false);
      // a twelfth of a second: the cadence the art was timed at
      setTMs((t) => Math.max(0, Math.min(plan.ms, t + dir * 84)));
    },
    [plan.ms],
  );

  // The lab's day/night is the game's own theme, not a lookalike: the point of the page is
  // judging artwork against the backdrop it will really sit on.
  useEffect(() => {
    applyTheme(theme === 'night' ? 'dark' : 'light');
    return () => applyTheme('auto');
  }, [theme]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.key === ' ') {
        e.preventDefault();
        setPlaying((p) => !p);
      } else if (e.key === 'ArrowRight') step(1);
      else if (e.key === 'ArrowLeft') step(-1);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [step]);

  // The stage is always drawn at the viewport's own pixel size, so "mobile" really is 360 px wide
  // on screen. Zoom tightens the viewBox around the perch instead of inflating the element, so a
  // close look at the toes does not push the transport off the page.
  const view = viewport === 'mobile' ? { w: 360, h: 320 } : { w: 620, h: 380 };
  const span = { w: view.w / zoom, h: view.h / zoom };
  const box = {
    x: perch.x - span.w / 2,
    y: perch.y - span.h * 0.62,
    w: span.w,
    h: span.h,
  };
  // `loaded` is in the deps only to repaint the counts when a fetch lands
  const s = useMemo(() => stats(), [loaded]);
  const groups = [...new Set(CHOICES.map((c) => c.group))];

  return (
    <div class="bird-lab" data-theme={theme}>
      <header>
        <h1>Bird V9 — motion lab</h1>
        <p>
          {Object.keys(FRAMES).length} calibrated frames (manifest v{CALIBRATION_VERSION}) · {s.loaded} fetched,{' '}
          {s.failed} failed · space plays, ← → step a frame. Nothing here runs in the game.
        </p>
      </header>

      <div class="lab-main">
        <aside class="lab-pick">
          {groups.map((g) => (
            <section key={g}>
              <h2>{g}</h2>
              {CHOICES.filter((c) => c.group === g).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  class={c.id === choiceId ? 'on' : ''}
                  onClick={() => setChoiceId(c.id)}
                >
                  {c.label}
                </button>
              ))}
            </section>
          ))}
        </aside>

        <div class="lab-stage-wrap">
          <Stage
            box={box}
            view={view}
            zoom={zoom}
            theme={theme}
            showTarget={showTarget}
            anchors={anchors}
            perch={perch}
            at={live}
            loading={!have}
          />

          <div class="lab-transport">
            <button type="button" onClick={() => setPlaying((p) => !p)}>
              {playing ? '❚❚ Pause' : '▶ Play'}
            </button>
            <button type="button" onClick={() => step(-1)}>
              ◀ Frame
            </button>
            <button type="button" onClick={() => step(1)}>
              Frame ▶
            </button>
            <button type="button" onClick={() => setTMs(0)}>
              ⟲ Replay
            </button>
            <label>
              Speed
              <select value={String(speed)} onChange={(e) => setSpeed(Number(e.currentTarget.value))}>
                {[0.1, 0.25, 0.5, 1, 1.5].map((v) => (
                  <option key={v} value={String(v)}>
                    {v}×
                  </option>
                ))}
              </select>
            </label>
            <input
              type="range"
              min={0}
              max={Math.round(plan.ms)}
              value={Math.round(tMs)}
              onInput={(e) => {
                setPlaying(false);
                setTMs(Number(e.currentTarget.value));
              }}
            />
            <output>
              {Math.round(tMs)} / {Math.round(plan.ms)} ms
            </output>
          </div>

          <div class="lab-toggles">
            <label>
              <input type="checkbox" checked={anchors} onChange={(e) => setAnchors(e.currentTarget.checked)} />
              Anchors
            </label>
            <label>
              <input type="checkbox" checked={showTarget} onChange={(e) => setShowTarget(e.currentTarget.checked)} />
              Target art
            </label>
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
                <option value="mobile">Mobile 360</option>
              </select>
            </label>
            <label>
              Zoom
              <select value={String(zoom)} onChange={(e) => setZoom(Number(e.currentTarget.value))}>
                {[1, 2, 3, 5, 8].map((v) => (
                  <option key={v} value={String(v)}>
                    {v}×
                  </option>
                ))}
              </select>
            </label>
            <label>
              Perch y
              <input
                type="range"
                min={BOARD.y - BOARD.rim - 10}
                max={BOARD.y - BOARD.rim + 30}
                step={0.5}
                value={perch.y}
                onInput={(e) => setPerch({ ...perch, y: Number(e.currentTarget.value) })}
              />
              <output>{perch.y.toFixed(1)}</output>
            </label>
          </div>
        </div>

        <aside class="lab-edit">
          {live ? (
            <Calibrator at={live} edits={edits} setEdits={setEdits} perch={perch} legacy={LEGACY_FEET} />
          ) : (
            <p class="lab-wait">Fetching {keys.length} sprites…</p>
          )}
        </aside>
      </div>

      <ContactSheet />
    </div>
  );
}

/** A frame as the editor currently has it, which may differ from what is on disk. */
function applyEdit(at: ReturnType<typeof sample>, edits: Record<string, Partial<Frame>>): ReturnType<typeof sample> {
  const e = edits[at.frame.key];
  if (!e) return at;
  const f: Frame = { ...at.frame, ...e };
  const [w, h] = sizeOf(f);
  // re-place with the edited anchor so a nudge is visible at once
  const foot = f.footAnchor ?? f.anchor;
  const torso = f.torsoAnchor ?? f.anchor;
  const used = at.grip >= 0.5 ? foot : torso;
  const anchorWas =
    at.grip >= 0.5 ? (at.frame.footAnchor ?? at.frame.anchor) : (at.frame.torsoAnchor ?? at.frame.anchor);
  const x = at.x + (anchorWas[0] * at.w - used[0] * w);
  const y = at.y + (anchorWas[1] * at.h - used[1] * h);
  return {
    ...at,
    frame: f,
    x,
    y,
    w,
    h,
    foot: f.footAnchor ? { x: x + f.footAnchor[0] * w, y: y + f.footAnchor[1] * h } : null,
    torso: f.torsoAnchor ? { x: x + f.torsoAnchor[0] * w, y: y + f.torsoAnchor[1] * h } : null,
  };
}

function Stage(props: {
  box: { x: number; y: number; w: number; h: number };
  view: { w: number; h: number };
  zoom: number;
  theme: Theme;
  showTarget: boolean;
  anchors: boolean;
  perch: { x: number; y: number };
  at: ReturnType<typeof sample> | null;
  loading: boolean;
}) {
  const { box, view, zoom, theme, showTarget, anchors, perch, at } = props;
  // marks are in stage units, so they must shrink as the viewBox tightens or they swamp the bird
  const hair = 1.5 / zoom;
  const sprite = at ? ready(at.frame.key) : null;
  return (
    <div class="lab-stage" data-theme={theme}>
      <svg
        viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`}
        width={view.w}
        height={view.h}
        role="img"
        aria-label="Bird animation preview"
      >
        <title>Bird animation preview</title>
        {showTarget && (
          <image
            href={artUrl('board_face.webp')}
            x={BOARD.x - 457.14 * 0.4375 * 0.5}
            y={BOARD.y - 457.14 * 0.4375 * 0.5}
            width={457.14 * 0.4375}
            height={457.14 * 0.4375}
          />
        )}
        {anchors && (
          <>
            {/* the rim as world geometry, which is what the toes must meet */}
            <circle
              cx={BOARD.x}
              cy={BOARD.y}
              r={BOARD.rim}
              fill="none"
              stroke="#e5484d"
              stroke-width={hair * 0.4}
              stroke-dasharray={`${hair * 2} ${hair * 1.4}`}
              opacity={0.8}
            />
            <path
              d={`M${perch.x - hair * 4},${perch.y} H${perch.x + hair * 4} M${perch.x},${perch.y - hair * 4} V${perch.y + hair * 4}`}
              stroke="#e5484d"
              stroke-width={hair * 0.6}
            />
            <path
              d={`M${LEGACY_FEET.x - hair * 2.5},${LEGACY_FEET.y} H${LEGACY_FEET.x + hair * 2.5}`}
              stroke="#8b8b8b"
              stroke-width={hair * 0.5}
            />
          </>
        )}
        {at && sprite && (
          <g opacity={at.opacity}>
            <image href={urlOf(at.frame)} x={at.x} y={at.y} width={at.w} height={at.h} preserveAspectRatio="none" />
            {anchors && (
              <>
                <rect
                  x={at.x}
                  y={at.y}
                  width={at.w}
                  height={at.h}
                  fill="none"
                  stroke="#1f6feb"
                  stroke-width={hair * 0.25}
                  opacity={0.5}
                />
                {at.foot && at.torso && (
                  <line
                    x1={at.foot.x}
                    y1={at.foot.y}
                    x2={at.torso.x}
                    y2={at.torso.y}
                    stroke="#8b8b8b"
                    stroke-width={hair * 0.25}
                    stroke-dasharray={`${hair * 0.7} ${hair * 0.7}`}
                  />
                )}
                {at.foot && <circle cx={at.foot.x} cy={at.foot.y} r={hair * 0.9} fill="#e5484d" />}
                {at.torso && <circle cx={at.torso.x} cy={at.torso.y} r={hair * 0.9} fill="#1f6feb" />}
              </>
            )}
          </g>
        )}
      </svg>
      {props.loading && <p class="lab-wait">loading sprites…</p>}
    </div>
  );
}

function Calibrator(props: {
  at: NonNullable<ReturnType<typeof sample>>;
  edits: Record<string, Partial<Frame> & { locked?: true }>;
  setEdits: (
    f: (e: Record<string, Partial<Frame> & { locked?: true }>) => Record<string, Partial<Frame> & { locked?: true }>,
  ) => void;
  perch: { x: number; y: number };
  legacy: { x: number; y: number };
}) {
  const { at, edits, setEdits, perch, legacy } = props;
  const f = at.frame;
  const edited = edits[f.key] ?? {};
  const nudge = (which: 'footAnchor' | 'torsoAnchor', dx: number, dy: number) => {
    const base = (edited[which] ?? f[which]) as readonly [number, number] | null;
    if (!base) return;
    setEdits((e) => ({
      ...e,
      [f.key]: { ...e[f.key], [which]: [base[0] + dx, base[1] + dy] as const, locked: true },
    }));
  };
  const rescale = (k: number) => {
    const base = (edited.world ?? f.world) as readonly [number, number];
    setEdits((e) => ({
      ...e,
      [f.key]: { ...e[f.key], world: [base[0] * k, base[1] * k] as const, locked: true },
    }));
  };
  const exportJson = () => {
    const out: Record<string, unknown> = {};
    for (const [key, e] of Object.entries(edits)) out[key] = { ...FRAMES[key], ...e };
    const blob = new Blob(
      [
        JSON.stringify(
          {
            $comment: 'Corrections from the motion lab. Merge into src/client/shot/bird9.calibration.json.',
            version: CALIBRATION_VERSION,
            frames: out,
          },
          null,
          2,
        ),
      ],
      { type: 'application/json' },
    );
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'bird9.calibration.patch.json';
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const [w, h] = sizeOf({ ...f, ...edited } as Frame);
  const footDrop = at.foot ? at.foot.y - perch.y : null;

  return (
    <>
      <h2>This frame</h2>
      <dl class="lab-facts">
        <dt>key</dt>
        <dd>{f.key}</dd>
        <dt>master</dt>
        <dd>{f.src}</dd>
        <dt>sprite</dt>
        <dd>
          {f.file} · {f.px[0]}×{f.px[1]}px
        </dd>
        <dt>drawn</dt>
        <dd>
          {w.toFixed(1)}×{h.toFixed(1)} units
        </dd>
        <dt>scale from</dt>
        <dd class={f.scaleFrom === 'family-median' ? 'warn' : ''}>{f.scaleFrom}</dd>
        <dt>registered on</dt>
        <dd>{f.anchorKind}</dd>
        <dt>grip</dt>
        <dd>{at.grip.toFixed(2)}</dd>
        <dt>toes vs perch</dt>
        <dd class={footDrop !== null && Math.abs(footDrop) > 0.6 ? 'warn' : ''}>
          {footDrop === null ? 'no foot' : `${footDrop >= 0 ? '+' : ''}${footDrop.toFixed(2)} units`}
        </dd>
        <dt>legacy feet</dt>
        <dd>
          {legacy.x}, {legacy.y}
        </dd>
      </dl>

      <h3>Nudge</h3>
      <div class="lab-nudge">
        <span>toes</span>
        <button type="button" onClick={() => nudge('footAnchor', -0.005, 0)}>
          ←
        </button>
        <button type="button" onClick={() => nudge('footAnchor', 0.005, 0)}>
          →
        </button>
        <button type="button" onClick={() => nudge('footAnchor', 0, -0.005)}>
          ↑
        </button>
        <button type="button" onClick={() => nudge('footAnchor', 0, 0.005)}>
          ↓
        </button>
      </div>
      <div class="lab-nudge">
        <span>chest</span>
        <button type="button" onClick={() => nudge('torsoAnchor', -0.005, 0)}>
          ←
        </button>
        <button type="button" onClick={() => nudge('torsoAnchor', 0.005, 0)}>
          →
        </button>
        <button type="button" onClick={() => nudge('torsoAnchor', 0, -0.005)}>
          ↑
        </button>
        <button type="button" onClick={() => nudge('torsoAnchor', 0, 0.005)}>
          ↓
        </button>
      </div>
      <div class="lab-nudge">
        <span>size</span>
        <button type="button" onClick={() => rescale(1 / 1.02)}>
          −2%
        </button>
        <button type="button" onClick={() => rescale(1.02)}>
          +2%
        </button>
      </div>

      <p class="lab-edits">
        {Object.keys(edits).length} frame{Object.keys(edits).length === 1 ? '' : 's'} edited
      </p>
      <button type="button" onClick={exportJson} disabled={!Object.keys(edits).length}>
        Export corrections
      </button>
      <button type="button" onClick={() => setEdits(() => ({}))} disabled={!Object.keys(edits).length}>
        Discard
      </button>
    </>
  );
}

/** Every frame at the size the game draws it, and again enlarged, for an alpha and identity pass. */
function ContactSheet() {
  const [open, setOpen] = useState(false);
  const [big, setBig] = useState(false);
  const [theme, setTheme] = useState<Theme>('day');
  const keys = useMemo(() => Object.keys(FRAMES).sort(), []);
  useEffect(() => {
    if (open) warm(keys);
  }, [open, keys]);
  if (!open)
    return (
      <div class="lab-sheet-bar">
        <button type="button" onClick={() => setOpen(true)}>
          Show every frame
        </button>
      </div>
    );
  return (
    <section class="lab-sheet" data-theme={theme}>
      <div class="lab-sheet-bar">
        <button type="button" onClick={() => setOpen(false)}>
          Hide
        </button>
        <label>
          <input type="checkbox" checked={big} onChange={(e) => setBig(e.currentTarget.checked)} />
          Enlarged
        </label>
        <label>
          Theme
          <select value={theme} onChange={(e) => setTheme(e.currentTarget.value as Theme)}>
            <option value="day">Day</option>
            <option value="night">Night</option>
          </select>
        </label>
      </div>
      <ul>
        {keys.map((k) => {
          const f = FRAMES[k] as Frame;
          const [w, h] = sizeOf(f);
          const k2 = big ? 4 : 1.4;
          return (
            <li key={k}>
              <img src={urlOf(f)} width={w * k2} height={h * k2} alt={k} loading="lazy" />
              <code>{k}</code>
              <small class={f.scaleFrom === 'family-median' ? 'warn' : ''}>{f.scaleFrom}</small>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
