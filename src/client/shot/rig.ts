import { urlOf } from './assets';
import { clamp, D2R, el, ik, type Point } from './math';
import type { Part, RigData, Theme } from './rigData';

const deg = (r: number) => r / D2R;
/** The marker each part group turns about. */
const GROUP_MARKER: Record<string, string> = {
  head: 'neck',
  'head/ear': 'ear',
  'head/feather': 'feather',
  tail: 'tail',
};

/** One frame of the character. Points are in stage units. */
export interface Pose {
  body: Point;
  rot: { head: number; ear: number; feather: number; tail: number };
  face: {
    eye: string;
    brow: string;
    mouth: string;
    look: Point;
    extras: Record<string, { o: number; dy?: number; r?: number }>;
  };
  bow: { x: number; y: number; rot: number; draw: number; wob: number };
  hand: { bow: Point; draw: Point };
  paw: { bow: string; draw: string };
  /**
   * Which way each elbow bends, from -1 to 1: 1 bends clockwise from the shoulder-to-hand line (down, for an arm
   * reaching forward), -1 the other way. Values between swing the elbow across the line, as if it turned toward the
   * viewer, so a change of side never jumps.
   */
  bend: { bow: number; draw: number };
  /** How far each paw turns to `angle` (degrees, in the stage) instead of following its forearm, 0 to 1. */
  wrist: { bow: { lock: number; angle: number }; draw: { lock: number; angle: number } };
  /** 1 while the bow is up in front of him (shooting), 0 while it hangs at his far side, behind the body. */
  bowFront: number;
  /**
   * 1 while he shoots: the whole drawing arm is drawn over his head, as the arm comes up across his face to the string.
   * 0 at rest and in the reactions: the upper arm goes under his head and only the end of the forearm and the paw over it.
   * Between, the arm over the head fades.
   */
  nearFront: number;
  shadow: { rx: number; o: number };
}

interface Node {
  name: string;
  part: Part;
  wrap: SVGElement;
  img: SVGElement;
}

/** Builds every layer of the scene inside `root` and poses the character with two-bone IK. */
/** Counts rigs built, so each page's mask ids differ. */
let rigs = 0;

export function buildRig(root: SVGElement, m: RigData, startTheme: Theme) {
  const U = m.unit;
  const [ox, oy] = m.origin;
  const mark = (name: string): [number, number] => m.markers[name] ?? [0, 0];
  let theme = startTheme;
  root.replaceChildren();

  const defs = el('defs', {}, root);
  const layers: Record<string, SVGElement> = {};
  for (const name of [...m.layers.filter((l) => l !== 'fx')]) layers[name] = el('g', { 'data-layer': name }, root);
  // One flat translucent wash at night, under the effects, so character and scenery share the same light.
  const wash = el('rect', { x: -1000, y: -200, width: 3000, height: 800, fill: m.nightWash.color }, root);
  wash.setAttribute('opacity', String(m.nightWash.opacity));
  const fx = el('g', {}, root);
  const layer = (name: string) => layers[name] as SVGElement;

  // character-space layers sit inside a group that carries the body's movement
  const inner = {
    body: el('g', {}, layer('body')),
    head: el('g', {}, layer('head')),
    /** The far (bow) arm, behind the torso and head. */
    armFar: el('g', {}, layer('armFar')),
    /** The near (drawing) arm, over the torso and under the head. */
    armNear: el('g', {}, layer('armNear')),
    /** The whole near arm again, over the head, shown while he shoots and faded out as a reaction takes over. */
    armNearFront: el('g', {}, layer('armNearFront')),
    /** The far end of the near forearm again, over the head: only it, and the paw, may cover the face. */
    handNear: el('g', {}, layer('handNear')),
  };
  // The bow and the paw holding it move together between the two bow depths.
  const bowRig = el('g', {}, layer('bowBack'));
  let bowIsFront = false;
  let nearShown = -1;
  const bow = el('g', {}, bowRig);
  const farPaws = el('g', {}, bowRig);
  const nearPaws = el('g', {}, layer('handNear'));
  // The distal mask over the forearm picture, whose elbow joint sits at 24% of its width and wrist at 94%: hidden at
  // the elbow, fading in over the next fifth of the bone, so the forearm can be seen crossing his cheek to the paw.
  const id = `shotDistal${++rigs}`;
  const fade = el('linearGradient', { id: `${id}Fade`, x1: 0, x2: 1, y1: 0, y2: 0 }, defs);
  el('stop', { offset: 0.33, 'stop-color': '#fff', 'stop-opacity': 0 }, fade);
  el('stop', { offset: 0.45, 'stop-color': '#fff', 'stop-opacity': 1 }, fade);
  const distal = el('mask', { id, maskContentUnits: 'objectBoundingBox' }, defs);
  el('rect', { width: 1, height: 1, fill: `url(#${id}Fade)` }, distal);
  const arrow = el('g', {}, layer('arrow'));
  const flight = el('g', {}, arrow);
  const stuck = el('g', { display: 'none' }, arrow);

  const grad = el('radialGradient', { id: 'shotShadow' }, defs);
  for (const [offset, a] of [
    [0, 0.95],
    [0.55, 0.62],
    [1, 0],
  ] as const) {
    el('stop', { offset, 'stop-color': m.shadow.color, 'stop-opacity': a * m.shadow.strength }, grad);
  }
  const shadow = el(
    'ellipse',
    { cx: mark('neck')[0], cy: 250, rx: 42 * m.shadow.widen, ry: m.shadow.ry, fill: 'url(#shotShadow)' },
    inner.body,
  );

  const image = (p: Part, parent: Element, href = urlOf(p.file)) =>
    el(
      'image',
      {
        href,
        width: p.size[0] / U,
        height: p.size[1] / U,
        x: -p.pivot[0] / U,
        y: -p.pivot[1] / U,
        preserveAspectRatio: 'none',
      },
      parent,
    );

  // ---- parts
  const nodes: Record<string, Node> = {};
  const groups: Record<string, { g: SVGElement; z: number }> = {};
  const placed: { parent: Element; z: number; node: Element }[] = [];
  const baseOf = (p: Part, name: string): Element => {
    if (p.container === 'arms') return name.startsWith('arm_bow') ? inner.armFar : inner.armNear;
    if (p.container === 'body' || p.container === 'head') return inner[p.container];
    if (p.container === 'bow') return bow;
    if (p.container === 'arrow') return p.role === 'flight' ? flight : p.role === 'stuck' ? stuck : layer('board');
    return layer(p.container);
  };
  for (const [name, p] of Object.entries(m.parts)) {
    if (p.paw || p.container === 'bird') continue; // built separately below
    const wrap = el('g');
    const img = image(p, wrap, p.theme && p.theme !== theme ? '' : urlOf(p.file));
    if (p.theme && p.theme !== theme) wrap.setAttribute('display', 'none');
    const [px, py] = p.anchor ? mark(p.anchor) : p.pos;
    wrap.setAttribute(
      'transform',
      p.role === 'flight' || p.role === 'stuck'
        ? `rotate(${p.rot}) scale(${p.scale})`
        : `translate(${px} ${py}) rotate(${p.rot}) scale(${p.scale})`,
    );
    nodes[name] = { name, part: p, wrap, img };
    if (p.container === 'env') {
      // A short, wide picture shows more than the 400 units of scenery, so mirrored copies carry it on at both sides.
      // They tuck a hair under the original so no seam shows.
      const id = `shot_${name}`;
      const w = p.size[0] / U;
      img.setAttribute('id', id);
      el('use', { href: `#${id}`, transform: 'translate(1 0) scale(-1 1)' }, wrap);
      el('use', { href: `#${id}`, transform: `translate(${2 * w - 1} 0) scale(-1 1)` }, wrap);
      wrap.appendChild(img);
    }
    if (!p.group) {
      placed.push({ parent: baseOf(p, name), z: p.role === 'hole' ? 1e6 : p.z, node: wrap });
      if (name === 'arm_draw_upper' || name === 'arm_draw_fore') {
        const copy = el('g');
        nodes[`${name}_front`] = { name: `${name}_front`, part: p, wrap: copy, img: image(p, copy) };
        placed.push({ parent: inner.armNearFront, z: p.z, node: copy });
      }
      if (name === 'arm_draw_fore') {
        const copy = el('g');
        const img2 = image(p, copy);
        img2.setAttribute('mask', `url(#${id})`);
        nodes.arm_draw_fore_distal = { name: 'arm_draw_fore_distal', part: p, wrap: copy, img: img2 };
        placed.push({ parent: inner.handNear, z: 0, node: copy });
      }
      continue;
    }
    // "head/feather" nests inside "head"; a group sits at the depth of its lowest part
    let path = '';
    for (const step of p.group.split('/')) {
      path = path ? `${path}/${step}` : step;
      groups[path] ??= { g: el('g'), z: p.z };
      const group = groups[path] as { g: SVGElement; z: number };
      group.z = Math.min(group.z, p.z);
    }
    placed.push({ parent: (groups[p.group] as { g: SVGElement }).g, z: p.z, node: wrap });
  }
  for (const [path, { g, z }] of Object.entries(groups)) {
    const up = path.includes('/') ? groups[path.slice(0, path.lastIndexOf('/'))]?.g : undefined;
    placed.push({ parent: up ?? (path === 'tail' ? inner.body : inner.head), z, node: g });
  }
  for (const c of placed.sort((a, b) => a.z - b.z)) c.parent.appendChild(c.node);

  const themed = Object.values(nodes).filter((n) => n.part.theme);
  const hole = nodes.arrow_hole;
  hole?.wrap.setAttribute('display', 'none');
  wash.setAttribute('display', theme === 'night' ? '' : 'none');

  // both hands can show any paw
  const paws = { bow: {} as Record<string, SVGElement>, draw: {} as Record<string, SVGElement> };
  const pawPart: Record<string, Part> = {};
  for (const side of ['bow', 'draw'] as const) {
    for (const p of Object.values(m.parts)) {
      if (!p.paw) continue;
      const wrap = el('g', { display: 'none' }, side === 'bow' ? farPaws : nearPaws);
      image(p, wrap);
      paws[side][p.paw] = wrap;
      pawPart[p.paw] = p;
    }
  }

  // bird: a strip of five frames, one visible at a time
  const birdPart = m.parts.bird_sheet as Part;
  const bird = el('g', {}, layer('bird'));
  const birdView = el('svg', { x: -20, y: -28, width: 40, height: 40, viewBox: '0 0 40 40', overflow: 'hidden' }, bird);
  el('image', { href: urlOf(birdPart.file), width: 200, height: 40, preserveAspectRatio: 'none' }, birdView);

  // ---- face
  const faces: Record<'eye' | 'brow' | 'mouth' | 'extra', Record<string, Node>> = {
    eye: {},
    brow: {},
    mouth: {},
    extra: {},
  };
  for (const n of Object.values(nodes)) {
    const f = n.part.face;
    if (f) faces[f][n.name.replace(f === 'extra' ? 'face_' : `face_${f}_`, '')] = n;
  }
  const shown = { eye: '', brow: '', mouth: '' };

  const line = (stroke: string, w: number) =>
    el('path', { fill: 'none', stroke, 'stroke-width': w, 'stroke-linecap': 'round' }, bow);
  /** Last solved joint chains, in stage units, for the preview's overlays. */
  const solved: Record<string, { shoulder: Point; elbow: Point; hand: Point; target: Point }> = {};
  const strings = [line(m.bow.outline, m.bow.outlineW), line(m.bow.string, m.bow.stringW)];

  function placeBone(n: Node | undefined, from: Point, to: Point) {
    if (!n) return;
    const a = deg(Math.atan2(to.y - from.y, to.x - from.x)) + n.part.rot;
    n.wrap.setAttribute(
      'transform',
      `translate(${from.x.toFixed(2)} ${from.y.toFixed(2)}) rotate(${a.toFixed(2)}) scale(${n.part.scale})`,
    );
  }

  const spin = (joint: [number, number], p: [number, number], a: number): [number, number] => {
    const c = Math.cos(a * D2R);
    const s = Math.sin(a * D2R);
    return [joint[0] + p[0] * c - p[1] * s, joint[1] + p[0] * s + p[1] * c];
  };

  function apply(pose: Pose) {
    const b = pose.body;
    const tf = `translate(${(ox + b.x).toFixed(2)} ${(oy + b.y).toFixed(2)})`;
    for (const g of Object.values(inner)) g.setAttribute('transform', tf);
    const turn: Record<string, number> = {
      head: pose.rot.head,
      'head/ear': pose.rot.ear,
      'head/feather': pose.rot.feather,
      tail: pose.rot.tail,
    };
    for (const [path, { g }] of Object.entries(groups)) {
      const [mx, my] = mark(GROUP_MARKER[path] ?? 'neck');
      g.setAttribute('transform', `rotate(${(turn[path] ?? 0).toFixed(2)} ${mx} ${my})`);
    }

    for (const k of ['eye', 'brow', 'mouth'] as const) {
      const want = pose.face[k];
      if (want === shown[k]) continue;
      for (const [name, n] of Object.entries(faces[k])) n.wrap.setAttribute('display', name === want ? '' : 'none');
      shown[k] = want;
    }
    const eye = faces.eye[pose.face.eye];
    if (eye) {
      const [ex, ey] = mark('eye');
      const { look } = pose.face;
      eye.wrap.setAttribute(
        'transform',
        `translate(${(ex + look.x * 0.5).toFixed(2)} ${(ey + look.y * 0.5).toFixed(2)}) rotate(${eye.part.rot}) scale(${eye.part.scale})`,
      );
    }
    for (const [name, n] of Object.entries(faces.extra)) {
      const e = pose.face.extras[name];
      const o = e?.o ?? 0;
      n.wrap.setAttribute('display', o > 0.01 ? '' : 'none');
      if (o <= 0.01) continue;
      const [x, y] = mark(n.part.anchor ?? 'neck');
      n.wrap.setAttribute('opacity', o.toFixed(3));
      n.wrap.setAttribute(
        'transform',
        `translate(${x} ${(y + (e?.dy ?? 0)).toFixed(2)}) rotate(${(n.part.rot + (e?.r ?? 0)).toFixed(2)}) scale(${n.part.scale})`,
      );
    }

    // the bow is up in front of him or hangs at his far side
    const front = pose.bowFront >= 0.5;
    if (front !== bowIsFront) {
      layer(front ? 'bowFront' : 'bowBack').appendChild(bowRig);
      // Up in front, the bow passes over the fingers wrapped round its grip, and the arrow lies over both; hanging at
      // his side, the paw closes over the bow.
      if (front) bowRig.insertBefore(farPaws, bow);
      else bowRig.appendChild(farPaws);
      bowIsFront = front;
    }
    // the near arm over the head fades in and out over the copy beneath it, so the change never pops
    const nf = Math.round(Math.min(1, Math.max(0, pose.nearFront)) * 100) / 100;
    if (nf !== nearShown) {
      inner.armNearFront.setAttribute('opacity', String(nf));
      inner.armNearFront.setAttribute('display', nf > 0 ? '' : 'none');
      inner.armNear.setAttribute('display', nf < 1 ? '' : 'none');
      nodes.arm_draw_fore_distal?.wrap.setAttribute('opacity', String(1 - nf));
      nodes.arm_draw_fore_distal?.wrap.setAttribute('display', nf < 1 ? '' : 'none');
      nearShown = nf;
    }

    // bow limbs bend with the draw; the string runs notch, nock, notch
    const w = pose.bow;
    bow.setAttribute('transform', `translate(${w.x.toFixed(2)} ${w.y.toFixed(2)}) rotate(${w.rot.toFixed(2)})`);
    const flex = m.bow.flexDeg * w.draw;
    for (const [n, a] of [
      [nodes.bow_limb_upper, -flex],
      [nodes.bow_limb_lower, flex],
    ] as const) {
      n?.wrap.setAttribute(
        'transform',
        `translate(${n.part.pos[0]} ${n.part.pos[1]}) rotate(${(a + n.part.rot).toFixed(2)}) scale(${n.part.scale})`,
      );
    }
    const nu = spin(m.bow.jointUpper, m.bow.notchUpper, -flex);
    const nl = spin(m.bow.jointLower, m.bow.notchLower, flex);
    const nx = m.bow.nockRest - m.bow.drawPx * w.draw;
    const d = `M${nu[0].toFixed(1)},${nu[1].toFixed(1)} L${nx.toFixed(1)},${(w.wob * 5).toFixed(1)} L${nl[0].toFixed(1)},${nl[1].toFixed(1)}`;
    for (const s of strings) s.setAttribute('d', d);

    // arms reach for their hand targets
    for (const side of ['bow', 'draw'] as const) {
      const [sx, sy] = mark(side === 'bow' ? 'shoulderBow' : 'shoulderDraw');
      const shoulder = { x: sx, y: sy };
      const target = { x: pose.hand[side].x - ox - b.x, y: pose.hand[side].y - oy - b.y };
      const sol = ik(shoulder, target, m.bones.upper, m.bones.fore, pose.bend[side]);
      placeBone(nodes[`arm_${side}_upper`], shoulder, sol.elbow);
      placeBone(nodes[`arm_${side}_fore`], sol.elbow, sol.hand);
      if (side === 'draw') {
        placeBone(nodes.arm_draw_fore_distal, sol.elbow, sol.hand);
        placeBone(nodes.arm_draw_upper_front, shoulder, sol.elbow);
        placeBone(nodes.arm_draw_fore_front, sol.elbow, sol.hand);
      }
      const st = (p: Point) => ({ x: p.x + ox + b.x, y: p.y + oy + b.y });
      solved[side] = { shoulder: st(shoulder), elbow: st(sol.elbow), hand: st(sol.hand), target: pose.hand[side] };
      const want = pose.paw[side];
      for (const [k, g] of Object.entries(paws[side])) g.setAttribute('display', k === want ? '' : 'none');
      const part = pawPart[want];
      if (part) {
        const follow = deg(Math.atan2(sol.hand.y - sol.elbow.y, sol.hand.x - sol.elbow.x));
        const { lock, angle } = pose.wrist[side];
        const turn = ((((angle - follow) % 360) + 540) % 360) - 180; // the short way round
        const a = follow + lock * turn + part.rot;
        paws[side][want]?.setAttribute(
          'transform',
          `translate(${(sol.hand.x + ox + b.x).toFixed(2)} ${(sol.hand.y + oy + b.y).toFixed(2)}) rotate(${a.toFixed(2)}) scale(${part.scale})`,
        );
      }
    }
    // the shadow stays on the ground when the character hops
    shadow.setAttribute('transform', `translate(0 ${-b.y})`);
    shadow.setAttribute('rx', String(pose.shadow.rx * m.shadow.widen));
    shadow.setAttribute('opacity', String(pose.shadow.o));
  }

  return {
    apply,
    joints: () => solved,
    arrow,
    board: layer('board'),
    /** The scenery layer, so a wide scene can scale it to cover. */
    env: layer('env'),
    fx,
    /** The other theme's images must already be loaded. */
    setTheme(t: Theme) {
      theme = t;
      for (const n of themed) {
        const on = n.part.theme === theme;
        if (on) n.img.setAttribute('href', urlOf(n.part.file));
        n.wrap.setAttribute('display', on ? '' : 'none');
      }
      wash.setAttribute('display', theme === 'night' ? '' : 'none');
    },
    /** Swaps the flying arrow for the one stuck in the target. `angle` (degrees) is undone, so it always reads clearly. */
    setStuck(on: boolean, angle = 0) {
      flight.setAttribute('display', on ? 'none' : '');
      stuck.setAttribute('display', on ? '' : 'none');
      if (on) stuck.setAttribute('transform', `translate(-6 0) rotate(${(-angle).toFixed(2)})`);
    },
    setHole(at: Point | null) {
      if (!hole) return;
      hole.wrap.setAttribute('display', at ? '' : 'none');
      if (at) {
        hole.wrap.setAttribute(
          'transform',
          `translate(${at.x.toFixed(2)} ${at.y.toFixed(2)}) rotate(${hole.part.rot}) scale(${hole.part.scale})`,
        );
      }
    },
    /** `t`: 0 perched, 1 gone. */
    setBird(t: number, frame: number, idle: number) {
      const [x, y] = birdPart.pos;
      bird.setAttribute(
        'transform',
        t > 0
          ? `translate(${(x + 140 * t).toFixed(2)} ${(y - 40 * t - 22 * Math.sin(t * Math.PI)).toFixed(2)}) rotate(${(-14 * t).toFixed(2)})`
          : `translate(${x} ${(y + idle).toFixed(2)})`,
      );
      birdView.setAttribute('viewBox', `${clamp(Math.round(frame), 0, 4) * 40} 0 40 40`);
      bird.setAttribute('opacity', t >= 1 ? '0' : '1');
    },
  };
}

export type Rig = ReturnType<typeof buildRig>;
