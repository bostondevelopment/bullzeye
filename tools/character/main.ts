/**
 * Character-only rig preview: the production rig ("after") beside a frozen copy of the checkpoint rig ("before"),
 * driven by the same shot timeline, with joint, bone, IK, layer and x-ray overlays. Development tool; not built.
 */

import * as afterAssets from '../../src/client/shot/assets';
import * as afterMath from '../../src/client/shot/math';
import * as afterPoses from '../../src/client/shot/poses';
import * as afterRig from '../../src/client/shot/rig';
import * as afterData from '../../src/client/shot/rigData';
import type { Reaction } from '../../src/domain/placement';
import * as beforeAssets from './before/assets';
import * as beforeMath from './before/math';
import * as beforePoses from './before/poses';
import * as beforeRig from './before/rig';
import * as beforeData from './before/rigData';

type Point = { x: number; y: number };
// biome-ignore lint/suspicious/noExplicitAny: two versions of the rig with slightly different shapes
type Any = any;

interface Kit {
  label: string;
  math: Any;
  poses: Any;
  rig: Any;
  data: Any;
  assets: Any;
}
const KITS: Kit[] = [
  {
    label: 'Before (checkpoint v6-immersive)',
    math: beforeMath,
    poses: beforePoses,
    rig: beforeRig,
    data: beforeData,
    assets: beforeAssets,
  },
  {
    label: 'After (production rig)',
    math: afterMath,
    poses: afterPoses,
    rig: afterRig,
    data: afterData,
    assets: afterAssets,
  },
];

const READY = 240;
const DRAW = 480;
const HOLD = 120;
const FLIGHT = 340;
const RELEASE = READY + DRAW + HOLD;
const SETTLE = 1100;
const D2R = Math.PI / 180;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** Where each reaction's arrow lands, in face radii from the centre (y down). */
const LANDING: Record<Reaction, { x: number; y: number; off?: 'low' }> = {
  bull: { x: 0, y: 0 },
  inner: { x: 0.12, y: -0.1 },
  strong: { x: -0.3, y: 0.25 },
  outer: { x: 0.5, y: -0.35 },
  edge: { x: -0.7, y: 0.5 },
  miss: { x: 0, y: 0, off: 'low' },
};

const $ = <T extends HTMLElement>(s: string) => document.querySelector(s) as T;
const state = {
  reaction: 'strong' as Reaction | 'idle',
  t: 0,
  playing: false,
  speed: 0.25,
  joints: true,
  bones: true,
  xray: false,
  tint: false,
  night: false,
  before: true,
  zoom: 'body',
};
const VIEW: Record<string, string> = { body: '0 30 210 280', arms: '30 100 170 140', wide: '-10 0 260 320' };
const LAYER_COLORS = [
  '#7a5af8',
  '#0e9384',
  '#dd2590',
  '#f79009',
  '#2e90fa',
  '#12b76a',
  '#f04438',
  '#667085',
  '#c11574',
  '#4e5ba6',
  '#b54708',
  '#155eef',
];

interface Pane {
  kit: Kit;
  svg: SVGSVGElement;
  rig: Any;
  poser: Any;
  overlay: SVGGElement;
  layersEl: HTMLElement;
  readout: HTMLElement;
  root: HTMLElement;
}

function el(name: string, attrs: Record<string, string | number> = {}, parent?: Element) {
  const e = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  parent?.appendChild(e);
  return e;
}

/** The shot geometry for a reaction, the way scene.ts plans it. */
function plan(pane: Pane, reaction: Reaction) {
  const m = pane.kit.data.RIG;
  const [cx, cy] = m.board.center;
  const R = m.board.faceRadius;
  const land = LANDING[reaction];
  const hit = land.off ? { x: 232, y: 298 } : { x: cx + land.x * R, y: cy + land.y * R };
  const gripFor = (aim: number): Point => (pane.poser.gripAt ? pane.poser.gripAt(aim) : pane.poser.grip);
  let grip = gripFor(0);
  let aim = clamp(Math.atan2(hit.y - grip.y, hit.x - grip.x), -14 * D2R, 14 * D2R);
  grip = gripFor(aim);
  aim = clamp(Math.atan2(hit.y - grip.y, hit.x - grip.x), -14 * D2R, 14 * D2R);
  const dir = { x: Math.cos(aim), y: Math.sin(aim) };
  const nockX = (d: number) => m.bow.nockRest - m.bow.drawPx * d;
  const impactAt = RELEASE + FLIGHT;
  return { m, hit, grip, aim, dir, nockX, impactAt, end: impactAt + SETTLE + 900 };
}

function momentAt(p: ReturnType<typeof plan>, reaction: Reaction, t: number) {
  const sinceRelease = t >= RELEASE ? t - RELEASE : -1;
  const sinceImpact = t >= p.impactAt ? t - p.impactAt : -1;
  const twang = Math.exp(-sinceRelease / 70) * Math.cos(sinceRelease / 13);
  let phase = 'react';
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
    if (t < p.impactAt) phase = 'flight';
  }
  const nock = { x: p.grip.x + p.nockX(draw) * p.dir.x, y: p.grip.y + p.nockX(draw) * p.dir.y };
  return { t, phase, reaction, draw, wobble, aim: p.aim, nock, hit: p.hit, sinceRelease, sinceImpact, reduced: false };
}

function duration() {
  if (state.reaction === 'idle') return 11000;
  return RELEASE + FLIGHT + SETTLE + 900;
}

function render(pane: Pane) {
  const { rig, poser, kit } = pane;
  const m = kit.data.RIG;
  let pose: Any;
  let arrowAt: string | null = null;
  if (state.reaction === 'idle') {
    pose = poser.idle(state.t, false);
    if (kit.poses.arrowAtRest) arrowAt = kit.poses.arrowAtRest(m, pose);
    else {
      const tipX = m.bow.nockRest + m.bow.arrowLen;
      const a = pose.bow.rot * D2R;
      arrowAt = `translate(${pose.bow.x + tipX * Math.cos(a)},${pose.bow.y + tipX * Math.sin(a)}) rotate(${pose.bow.rot})`;
    }
  } else {
    const p = plan(pane, state.reaction);
    const c = momentAt(p, state.reaction, state.t);
    const start = poser.idle(0, false);
    pose = state.t < READY ? kit.poses.blend(start, poser.pose(c), easeInOut(state.t / READY)) : poser.pose(c);
    if (state.t >= p.impactAt + SETTLE) pose = kit.poses.linger(pose, state.t - p.impactAt - SETTLE);
    if (c.phase !== 'flight' && c.phase !== 'react') {
      const lx = p.nockX(pose.bow.draw) + m.bow.arrowLen;
      const a = pose.bow.rot * D2R;
      arrowAt = `translate(${pose.bow.x + lx * Math.cos(a)},${pose.bow.y + lx * Math.sin(a)}) rotate(${pose.bow.rot})`;
    }
  }
  rig.apply(pose);
  rig.setStuck(false);
  rig.arrow.setAttribute('opacity', arrowAt ? '1' : '0');
  if (arrowAt) rig.arrow.setAttribute('transform', arrowAt);
  drawOverlay(pane, pose);
}

function drawOverlay(pane: Pane, pose: Any) {
  const o = pane.overlay;
  o.replaceChildren();
  const m = pane.kit.data.RIG;
  const joints = pane.rig.joints ? pane.rig.joints() : {};
  const reach = m.bones.upper + m.bones.fore;
  const notes: string[] = [];
  for (const [side, color] of [
    ['draw', '#ff6a00'],
    ['bow', '#00a3c4'],
  ] as const) {
    const j = joints[side];
    if (!j) continue;
    if (state.bones) {
      el(
        'circle',
        {
          cx: j.shoulder.x,
          cy: j.shoulder.y,
          r: reach,
          fill: 'none',
          stroke: color,
          'stroke-width': 0.4,
          'stroke-dasharray': '2 2',
          opacity: 0.6,
        },
        o,
      );
      el(
        'polyline',
        {
          points: `${j.shoulder.x},${j.shoulder.y} ${j.elbow.x},${j.elbow.y} ${j.hand.x},${j.hand.y}`,
          fill: 'none',
          stroke: color,
          'stroke-width': 1.6,
          'stroke-linejoin': 'round',
          opacity: 0.9,
        },
        o,
      );
      el(
        'path',
        {
          d: `M${j.target.x - 3},${j.target.y} h6 M${j.target.x},${j.target.y - 3} v6`,
          stroke: '#111',
          'stroke-width': 0.8,
        },
        o,
      );
    }
    if (state.joints) {
      for (const [k, r] of [
        ['shoulder', 2.6],
        ['elbow', 2.2],
        ['hand', 2],
      ] as const) {
        el('circle', { cx: j[k].x, cy: j[k].y, r, fill: color, stroke: '#fff', 'stroke-width': 0.8 }, o);
      }
    }
    const miss = Math.hypot(j.hand.x - j.target.x, j.hand.y - j.target.y);
    const l1 = Math.hypot(j.elbow.x - j.shoulder.x, j.elbow.y - j.shoulder.y);
    const l2 = Math.hypot(j.hand.x - j.elbow.x, j.hand.y - j.elbow.y);
    const bend =
      (Math.atan2(j.hand.y - j.elbow.y, j.hand.x - j.elbow.x) -
        Math.atan2(j.elbow.y - j.shoulder.y, j.elbow.x - j.shoulder.x)) /
      D2R;
    const name = side === 'draw' ? 'near (draw)' : 'far (bow)';
    notes.push(
      `${name}: upper ${l1.toFixed(1)} fore ${l2.toFixed(1)} bend ${(((bend + 540) % 360) - 180).toFixed(0)}°` +
        (miss > 0.6 ? `  <span class="warn">hand ${miss.toFixed(1)} short of target</span>` : '  on target'),
    );
  }
  // bow: notches and the nock
  if (state.joints) {
    const w = pose.bow;
    const a = w.rot * D2R;
    const flex = m.bow.flexDeg * w.draw * D2R;
    const spin = (p: [number, number], f: number): Point => {
      const x = p[0] * Math.cos(f) - p[1] * Math.sin(f);
      const y = p[0] * Math.sin(f) + p[1] * Math.cos(f);
      return { x: w.x + x * Math.cos(a) - y * Math.sin(a), y: w.y + x * Math.sin(a) + y * Math.cos(a) };
    };
    const nu = spin(m.bow.notchUpper, -flex);
    const nl = spin(m.bow.notchLower, flex);
    const nx = m.bow.nockRest - m.bow.drawPx * w.draw;
    const nock = { x: w.x + nx * Math.cos(a), y: w.y + nx * Math.sin(a) };
    for (const p of [nu, nl])
      el('circle', { cx: p.x, cy: p.y, r: 1.4, fill: '#fff', stroke: '#6b4a2a', 'stroke-width': 0.8 }, o);
    el('circle', { cx: nock.x, cy: nock.y, r: 1.6, fill: '#ffd400', stroke: '#6b4a2a', 'stroke-width': 0.8 }, o);
    el('circle', { cx: w.x, cy: w.y, r: 1.6, fill: '#6b4a2a' }, o);
    const dh = joints.draw ? Math.hypot(joints.draw.hand.x - nock.x, joints.draw.hand.y - nock.y) : 0;
    const bh = joints.bow ? Math.hypot(joints.bow.hand.x - w.x, joints.bow.hand.y - w.y) : 0;
    notes.push(
      `bow ${w.rot.toFixed(0)}°  draw ${w.draw.toFixed(2)}  grip-to-riser ${bh.toFixed(1)}  draw-hand-to-nock ${dh.toFixed(1)}  paws ${pose.paw.draw}/${pose.paw.bow}`,
    );
  }
  pane.readout.innerHTML = notes.join('\n');
  // layer order, back to front
  const order = [...pane.svg.querySelectorAll('[data-layer]')]
    .filter((g) => !['env', 'stand', 'board', 'bird'].includes(g.getAttribute('data-layer') ?? ''))
    .map((g) => g.getAttribute('data-layer') ?? '');
  pane.layersEl.innerHTML = `back → front: ${order.map((n, i) => `<span style="background:${LAYER_COLORS[i % LAYER_COLORS.length]}">${n}</span>`).join('')}`;
  pane.svg.querySelectorAll<SVGGElement>('[data-layer]').forEach((g) => {
    const i = order.indexOf(g.getAttribute('data-layer') ?? '');
    g.style.filter = state.tint && i >= 0 ? `url(#tint${i})` : '';
  });
}

function makeTints(svg: SVGSVGElement) {
  const defs = el('defs', {}, svg);
  LAYER_COLORS.forEach((c, i) => {
    const f = el('filter', { id: `tint${i}`, 'color-interpolation-filters': 'sRGB' }, defs);
    el('feFlood', { 'flood-color': c, 'flood-opacity': 0.55, result: 'c' }, f);
    el('feComposite', { in: 'c', in2: 'SourceAlpha', operator: 'in', result: 'm' }, f);
    el('feBlend', { in: 'm', in2: 'SourceGraphic', mode: 'multiply' }, f);
  });
}

async function makePane(kit: Kit): Promise<Pane> {
  await kit.assets.loadArt('day');
  await kit.assets.loadArt('night');
  const root = document.createElement('figure');
  root.style.order = String(KITS.indexOf(kit));
  root.innerHTML = `<figcaption><strong>${kit.label}</strong><span class="t"></span></figcaption><div class="stage"></div><div class="layers"></div><div class="readout"></div>`;
  $('#panes').appendChild(root);
  const svg = el('svg', { class: 'char', viewBox: VIEW.body }) as SVGSVGElement;
  root.querySelector('.stage')?.appendChild(svg);
  makeTints(svg);
  const world = el('g', {}, svg);
  const rig = kit.rig.buildRig(world, kit.data.RIG, 'day');
  const poser = kit.poses.createPoser(kit.data.RIG, 1);
  const overlay = el('g', { class: 'overlay' }, svg) as SVGGElement;
  return {
    kit,
    svg,
    rig,
    poser,
    overlay,
    layersEl: root.querySelector('.layers') as HTMLElement,
    readout: root.querySelector('.readout') as HTMLElement,
    root,
  };
}

const panes = await Promise.all(KITS.map(makePane));

function keyMoments(): [string, number][] {
  if (state.reaction === 'idle')
    return [
      ['Loop start', 0],
      ['Sizes up target', 3400],
      ['Reads question', 6400],
      ['Tests bow', 9100],
    ];
  const impact = RELEASE + FLIGHT;
  return [
    ['Idle (shot start)', 0],
    ['Prepare (raise)', READY * 0.6],
    ['Draw starts', READY + 20],
    ['Half draw', READY + DRAW * 0.5],
    ['Full draw', RELEASE - 20],
    ['Release', RELEASE + 40],
    ['Follow-through', RELEASE + 160],
    ['Impact', impact + 20],
    ['Reaction', impact + 420],
    ['Settled', impact + SETTLE + 300],
  ];
}

function renderKeys() {
  const keys = $('#keys');
  keys.replaceChildren();
  for (const [name, t] of keyMoments()) {
    const b = document.createElement('button');
    b.textContent = name;
    b.onclick = () => setT(t);
    keys.appendChild(b);
  }
}

function setT(t: number) {
  state.t = clamp(t, 0, duration());
  ($('#t') as HTMLInputElement).value = String(state.t);
  $('#tout').textContent = `${state.t.toFixed(0)} ms`;
  draw();
}

function draw() {
  for (const p of panes) {
    p.root.style.display = p.kit.label.startsWith('Before') && !state.before ? 'none' : '';
    p.root.classList.toggle('xray', state.xray);
    p.svg.setAttribute('viewBox', VIEW[state.zoom] ?? VIEW.body);
    p.root.querySelector('.stage')?.classList.toggle('night', state.night);
    render(p);
  }
}

function sync() {
  ($('#t') as HTMLInputElement).max = String(duration());
  renderKeys();
}

let last = 0;
function tick(now: number) {
  if (state.playing) {
    const dt = Math.min(100, now - last) * state.speed;
    let t = state.t + dt;
    if (t > duration()) t = 0;
    setT(t);
  }
  last = now;
  requestAnimationFrame(tick);
}

$('#reaction').onchange = (e) => {
  state.reaction = (e.target as HTMLSelectElement).value as Reaction | 'idle';
  sync();
  setT(0);
};
$('#speed').onchange = (e) => {
  state.speed = Number((e.target as HTMLSelectElement).value);
};
$('#zoom').onchange = (e) => {
  state.zoom = (e.target as HTMLSelectElement).value;
  draw();
};
const toggle = (
  id: string,
  key: 'joints' | 'bones' | 'xray' | 'tint' | 'night' | 'before' | 'playing',
  after?: () => void,
) => {
  const b = $(id);
  b.onclick = () => {
    state[key] = !state[key];
    b.setAttribute('aria-pressed', String(state[key]));
    if (id === '#play') b.textContent = state.playing ? 'Pause' : 'Play';
    after?.();
    draw();
  };
};
toggle('#play', 'playing');
toggle('#tJoints', 'joints');
toggle('#tBones', 'bones');
toggle('#tXray', 'xray');
toggle('#tTint', 'tint');
toggle('#tBefore', 'before');
toggle('#tNight', 'night', () => {
  for (const p of panes) p.rig.setTheme(state.night ? 'night' : 'day');
});
($('#t') as HTMLInputElement).oninput = (e) => setT(Number((e.target as HTMLInputElement).value));
$('#back').onclick = () => setT(state.t - 16);
$('#fwd').onclick = () => setT(state.t + 16);

// automation hook for contact sheets
Object.assign(window, {
  preview: {
    set(s: Partial<typeof state>) {
      Object.assign(state, s);
      for (const p of panes) p.rig.setTheme(state.night ? 'night' : 'day');
      sync();
      setT(state.t);
    },
    keys: keyMoments,
    duration,
    ready: true,
  },
});
sync();
setT(0);
requestAnimationFrame(tick);
