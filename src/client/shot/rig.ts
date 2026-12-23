import { urlOf } from './assets';
import type { BirdPose } from './bird';
import { buildBird } from './birdRig';
import { D2R, el, ik, type Point } from './math';
import type { Part, RigData, Theme } from './rigData';

const deg = (r: number) => r / D2R;

/**
 * Which head he is wearing. `base` is the painted 3/4 head the game has always drawn, built from
 * its own hat, horns and fur. The other two are single flattened assemblies, used only while he
 * turns to look at the player: they carry hat, horns, both ears, muzzle and ring together, and
 * they carry no eyes, brow or mouth, so the face overlays stay live channels at every angle.
 */
export type HeadView = 'base' | 'turn25' | 'front';

/** The marker each part group turns about. */
const GROUP_MARKER: Record<string, string> = {
  head: 'neck',
  'head/ear': 'ear',
  'head/feather': 'feather',
  tail: 'tail',
};

/**
 * One leg, bent. The ankle is a point in the stage, like the hands, so a hoof put on the ground
 * stays there while the body breathes over it. `pitch` turns the hoof about that ankle, in degrees,
 * positive digging the toe into the dirt.
 */
export interface LegPose {
  ankle: Point;
  pitch: number;
}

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
  /**
   * Shifts each shoulder off its calibrated marker, in stage units, so he can roll them. The arms
   * are solved from wherever the shoulder ends up, and the torso is broad enough that a couple of
   * units never opens a gap.
   */
  shoulder: { bow: Point; draw: Point };
  /**
   * The legs, while one of them is pawing the dirt. `null` -- which is every pose but the scrape --
   * leaves the two calibrated planted legs exactly as they have always been drawn, so nothing that
   * does not care about legs has to say anything about them.
   *
   * When it is set, BOTH legs are drawn from their split pieces, the supporting one simply held at
   * its resting ankle. Pinning it in the stage is what keeps its hoof on its ground mark while the
   * body leans away.
   */
  legs: { near: LegPose; far: LegPose } | null;
  /**
   * Which way his head is facing. Every pose but the camera glance leaves this `base`, so nothing
   * that does not care about the glance has to say anything about it.
   */
  headView: HeadView;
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
  /**
   * Dirt he kicks up, in two groups: the cloud behind his legs, and the odd fleck that escapes over
   * him. Both are direct children of the root rather than of the body, so a puff dropped on the
   * ground stays on the ground while he breathes and leans over it.
   */
  const dustBack = el('g', { 'data-layer': 'dustBack' });
  root.insertBefore(dustBack, layers.body as SVGElement);
  // One flat translucent wash at night, under the effects, so character and scenery share the same light.
  const wash = el('rect', { x: -1000, y: -200, width: 3000, height: 800, fill: m.nightWash.color }, root);
  wash.setAttribute('opacity', String(m.nightWash.opacity));
  // Over the character but still under the wash, so night grades the grit with everything else.
  const dustFront = el('g', { 'data-layer': 'dustFront' });
  root.insertBefore(dustFront, wash);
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
  // Back to front: the paw, then the bow over the fingers wrapped round its grip, then (in its own layer) the arrow.
  const farPaws = el('g', {}, bowRig);
  const bow = el('g', {}, bowRig);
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
  /** Everything above the ground line, for an arrow whose head is in the dirt. */
  const aboveGround = el('clipPath', { id: `${id}Ground` }, defs);
  const sky = el('rect', { x: -1000, y: -1000, width: 3000 }, aboveGround);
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

  /**
   * Each leg exists twice over: the calibrated planted sprite the game has always drawn, and the
   * same picture cut into thigh, shank and hoof so a hoof can be lifted. Only one form shows at a
   * time, and at rest the pieces recompose into the sprite, so the change-over cannot be seen.
   */
  const LEG_SIDES = ['near', 'far'] as const;
  const legWhole = { near: nodes.leg_front, far: nodes.leg_back };
  const legPieces = {
    near: { thigh: nodes.leg_near_thigh, shank: nodes.leg_near_shank, hoof: nodes.leg_near_hoof },
    far: { thigh: nodes.leg_far_thigh, shank: nodes.leg_far_shank, hoof: nodes.leg_far_hoof },
  };
  let legsSplit = false;
  for (const side of LEG_SIDES) {
    for (const n of Object.values(legPieces[side])) n?.wrap.setAttribute('display', 'none');
  }

  /**
   * The head he turns with. The four painted pieces below are what the assembly stands in for, so
   * exactly one of the two is ever on screen -- never a second nose ring or a ghost horn. The
   * glance art starts hidden and, if its files never arrive, simply stays that way.
   */
  const baseHead = [nodes.head, nodes.hat, nodes.horn_near, nodes.horn_far];
  const assembly: Record<Exclude<HeadView, 'base'>, Node | undefined> = {
    turn25: nodes.head_turn25,
    front: nodes.head_front,
  };
  let headShown: HeadView = 'base';
  /**
   * The near ear, cut off the painted head so it can flick. Off by default and switched on its
   * own: it is a separate piece of art from the glance and stands or falls separately. While it
   * is on, the earless base stands in for the head -- never both, or he grows a second ear.
   */
  let earSplit = false;
  const setEarSplit = (on: boolean) => {
    // The ear draws over the healed base, which is the order its cut was checked in: the root
    // overlaps the fur it was lifted off, so behind the head it would disappear entirely.
    if (on === earSplit || !nodes.head_no_ear || !nodes.ear_near) return;
    earSplit = on;
    if (headShown === 'base') {
      nodes.head?.wrap.setAttribute('display', on ? 'none' : '');
      nodes.head_no_ear.wrap.setAttribute('display', on ? '' : 'none');
    }
    nodes.ear_near.wrap.setAttribute('display', on ? '' : 'none');
  };
  for (const n of Object.values(nodes)) {
    if (n.part.role === 'glance') n.wrap.setAttribute('display', 'none');
  }

  // bird: on the target's rim, with a life of its own while it waits
  const birdPart = m.parts.bird_sheet as Part;
  const bird = buildBird(layer('bird'), defs, urlOf(birdPart.file), birdPart.pos);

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
    // The head he is wearing. Swapping is all-or-nothing: the painted pieces go together and the
    // assembly comes in whole, so no frame can show one of each.
    if (pose.headView !== headShown) {
      const alt = pose.headView !== 'base';
      for (const n of baseHead) n?.wrap.setAttribute('display', alt ? 'none' : '');
      // The assemblies carry both ears already, so the split pieces stand down for the turn.
      if (earSplit) {
        nodes.head?.wrap.setAttribute('display', 'none');
        nodes.head_no_ear?.wrap.setAttribute('display', alt ? 'none' : '');
        nodes.ear_near?.wrap.setAttribute('display', alt ? 'none' : '');
      }
      assembly.turn25?.wrap.setAttribute('display', pose.headView === 'turn25' ? '' : 'none');
      assembly.front?.wrap.setAttribute('display', pose.headView === 'front' ? '' : 'none');
      // Face on, the live plume is foreshortened to nothing, so a painted frontal one takes over.
      // At 25 degrees the live feather still reads, and keeping it there means only one swap.
      nodes.feather?.wrap.setAttribute('display', pose.headView === 'front' ? 'none' : '');
      nodes.feather_front?.wrap.setAttribute('display', pose.headView === 'front' ? '' : 'none');
      headShown = pose.headView;
    }

    const turn: Record<string, number> = {
      head: pose.rot.head,
      'head/ear': pose.rot.ear,
      'head/feather': pose.rot.feather,
      tail: pose.rot.tail,
    };
    // The quill sits at a different place on each head, and the plume must turn about its own
    // quill, not the one it had a frame ago.
    const quill = pose.headView === 'front' ? 'featherFront' : pose.headView === 'turn25' ? 'featherTurn25' : 'feather';
    for (const [path, { g }] of Object.entries(groups)) {
      const [mx, my] = mark(path === 'head/feather' ? quill : (GROUP_MARKER[path] ?? 'neck'));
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
      const [ex, ey] = mark(eye.part.anchor ?? 'eye');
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

    const st = (p: Point) => ({ x: p.x + ox + b.x, y: p.y + oy + b.y });

    // legs: the planted pair, or the split pieces bent round a lifted hoof
    const split = pose.legs !== null;
    if (split !== legsSplit) {
      for (const side of LEG_SIDES) {
        legWhole[side]?.wrap.setAttribute('display', split ? 'none' : '');
        for (const n of Object.values(legPieces[side])) n?.wrap.setAttribute('display', split ? '' : 'none');
      }
      legsSplit = split;
    }
    if (pose.legs) {
      for (const side of LEG_SIDES) {
        const leg = pose.legs[side];
        const big = side === 'near' ? 'Near' : 'Far';
        const [hx, hy] = mark(`hip${big}`);
        const [kx, ky] = mark(`knee${big}`);
        const [ax, ay] = mark(`ankle${big}`);
        const hip = { x: hx, y: hy };
        // Bone lengths are read off the markers, which the phone's larger character already scales,
        // so there is no second copy of the leg's length to keep in step.
        const thigh = Math.hypot(kx - hx, ky - hy);
        const shank = Math.hypot(ax - kx, ay - ky);
        // The ankle is given in the stage, so a hoof set down on the dirt stays there while he breathes.
        const target = { x: leg.ankle.x - ox - b.x, y: leg.ankle.y - oy - b.y };
        // -1 takes the knee forward, toward the target, the way a foot comes up to scuff the ground.
        //
        // Not the shared `ik`, which pulls a fully stretched limb half a unit short of its target to
        // keep the solve away from its degenerate case. An arm never notices; a standing leg is at
        // full stretch all the time, so that half unit would lift every hoof off the dirt and make
        // the split leg sit higher than the painted one it replaces. At or past full stretch the leg
        // is simply straight and the ankle is exactly where it was asked to be.
        const reach = Math.hypot(target.x - hip.x, target.y - hip.y);
        const sol =
          reach >= thigh + shank - 0.5
            ? {
                elbow: {
                  x: hip.x + ((target.x - hip.x) * thigh) / reach,
                  y: hip.y + ((target.y - hip.y) * thigh) / reach,
                },
                hand: target,
              }
            : ik(hip, target, thigh, shank, -1);
        placeBone(legPieces[side].thigh, hip, sol.elbow);
        placeBone(legPieces[side].shank, sol.elbow, sol.hand);
        const hoof = legPieces[side].hoof;
        if (hoof) {
          hoof.wrap.setAttribute(
            'transform',
            `translate(${sol.hand.x.toFixed(2)} ${sol.hand.y.toFixed(2)}) rotate(${(leg.pitch + hoof.part.rot).toFixed(2)}) scale(${hoof.part.scale})`,
          );
        }
        solved[`leg${big}`] = { shoulder: st(hip), elbow: st(sol.elbow), hand: st(sol.hand), target: leg.ankle };
      }
    }

    // arms reach for their hand targets
    for (const side of ['bow', 'draw'] as const) {
      const [sx, sy] = mark(side === 'bow' ? 'shoulderBow' : 'shoulderDraw');
      const off = pose.shoulder[side];
      const shoulder = { x: sx + off.x, y: sy + off.y };
      const target = { x: pose.hand[side].x - ox - b.x, y: pose.hand[side].y - oy - b.y };
      const sol = ik(shoulder, target, m.bones.upper, m.bones.fore, pose.bend[side]);
      placeBone(nodes[`arm_${side}_upper`], shoulder, sol.elbow);
      placeBone(nodes[`arm_${side}_fore`], sol.elbow, sol.hand);
      if (side === 'draw') {
        placeBone(nodes.arm_draw_fore_distal, sol.elbow, sol.hand);
        placeBone(nodes.arm_draw_upper_front, shoulder, sol.elbow);
        placeBone(nodes.arm_draw_fore_front, sol.elbow, sol.hand);
      }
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
    dustBack,
    dustFront,
    apply,
    setEarSplit,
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
    /** Hides whatever part of the arrow is below this height, as if it were in the ground. `null` shows it all. */
    setBuried(groundY: number | null) {
      if (groundY === null) {
        layer('arrow').removeAttribute('clip-path');
        return;
      }
      sky.setAttribute('height', String(1000 + groundY));
      layer('arrow').setAttribute('clip-path', `url(#${id}Ground)`);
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
    /** `t`: 0 perched, 1 gone. While perched, `perch` says what it is up to; in flight, `frame` is the wingbeat. */
    setBird(t: number, frame: number, perch?: BirdPose) {
      bird.set(t, frame, perch);
    },
  };
}

export type Rig = ReturnType<typeof buildRig>;
