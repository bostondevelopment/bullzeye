// Image-driven character rig. Reads a manifest, builds SVG <image> parts in layers, and poses them with 2-bone IK.
// Art is replaceable: change the images and the manifest, never this file or the animation logic.
import { clamp, D2R, el, ik, lerp } from '../harness.js';

// Built from a variable on purpose: Vite treats new URL('literal/...', import.meta.url) as a bundled asset or glob.
const ART_DIR = 'art/';
const GROUP_MARKER = { head: 'neck', 'head/ear': 'ear', 'head/feather': 'feather', tail: 'tail' };
const deg = (r) => r / D2R;

export async function loadManifest(set = 'placeholder', source = 'disk') {
  // Not written as new URL(..., import.meta.url) on purpose: Vite would treat that as a bundled asset.
  const here = import.meta.url;
  const base = new URL(`${ART_DIR}${set}/`, here);
  let m = await (await fetch(new URL('manifest.json', base), { cache: 'no-store' })).json();
  if (source === 'local') {
    const saved = localStorage.getItem(`bullzeye.rig.${set}`);
    if (saved) m = JSON.parse(saved);
  }
  m._base = base.href;
  m._set = set;
  return m;
}

/** The unmodified generator output for a set, if there is one (calibration is a diff against this). */
export async function loadGenerated(set) {
  const base = new URL(`${ART_DIR}${set}/`, import.meta.url);
  for (const f of ['manifest.generated.json', 'manifest.json']) {
    const r = await fetch(new URL(f, base), { cache: 'no-store' });
    if (r.ok) return { json: await r.json(), file: f };
  }
  return null;
}

/** Sparse difference between two manifests: only changed leaves, objects merged key by key, arrays replaced whole. */
export function diffManifest(base, cur) {
  const out = {};
  for (const k of Object.keys(cur)) {
    if (k.startsWith('_')) continue;
    const a = base?.[k];
    const b = cur[k];
    if (b && typeof b === 'object' && !Array.isArray(b)) {
      const d = diffManifest(a && typeof a === 'object' ? a : {}, b);
      if (Object.keys(d).length) out[k] = d;
    } else if (JSON.stringify(a) !== JSON.stringify(b)) out[k] = b;
  }
  return out;
}

/**
 * Returns a copy of the manifest with the character enlarged by `k` about a point on the ground (character space).
 * Only the character and what it holds (body, head, arms, paws, bow, arrow) scale. Board, scenery and bird do not.
 * Use it to compose the character differently on small screens without touching the art or the animation logic.
 */
export function scaleManifest(m, k, anchor = [70, 248]) {
  if (k === 1) return m;
  const c = JSON.parse(JSON.stringify(m));
  const sp = (p) => [anchor[0] + k * (p[0] - anchor[0]), anchor[1] + k * (p[1] - anchor[1])];
  for (const key of Object.keys(c.markers)) c.markers[key] = sp(c.markers[key]);
  c.bones.upper *= k;
  c.bones.fore *= k;
  const b = c.bow;
  for (const key of ['jointUpper', 'jointLower', 'notchUpper', 'notchLower']) b[key] = b[key].map((v) => v * k);
  b.nockRest *= k;
  b.drawPx *= k;
  if (b.arrowLen) b.arrowLen *= k;
  if (c.footY) c.footY = sp([0, c.footY])[1];
  const CHAR = ['body', 'head', 'arms', 'paws', 'bow', 'arrow'];
  for (const p of Object.values(c.parts)) {
    if (!CHAR.includes(p.container)) continue;
    p.scale = (p.scale ?? 1) * k;
    if (['body', 'head'].includes(p.container)) p.pos = sp(p.pos);
  }
  c.charScale = k;
  return c;
}

/** Parts marked `theme: 'day' | 'night'` are only fetched for the theme in use; rig.setTheme() loads the other on demand. */
export function preload(m, theme = 'day') {
  return Promise.all(
    Object.values(m.parts).filter((p) => !p.theme || p.theme === theme).map(
      (p) =>
        new Promise((res) => {
          const i = new Image();
          i.onload = i.onerror = () => res();
          i.src = new URL(p.file, m._base).href;
        }),
    ),
  );
}

/**
 * Builds all layers inside `root` (an SVG <g>). Returns the rig. The page owns the stage, harness and timeline.
 * Elements with the ids boardG, arrow and fx are created because the timeline harness drives them.
 */
export function buildRig(root, m, theme = 'day') {
  let themeNow = theme;
  const U = m.unit;
  const [ox, oy] = m.origin;
  root.replaceChildren();
  const layers = {};
  const defs = el('defs', {}, root);
  for (const name of m.layers) layers[name] = el('g', { 'data-layer': name }, root);
  layers.board.id = 'boardG';
  layers.fx.id = 'fx';
  // Night: one flat translucent wash over the whole scene (below the effects) so characters and scenery share the same light.
  const wash = m.nightWash ? el('rect', { x: -20, y: -20, width: 440, height: 370, fill: m.nightWash.color, opacity: m.nightWash.opacity, display: theme === 'night' ? '' : 'none' }) : null;
  if (wash) root.insertBefore(wash, layers.fx);

  const nodes = {}; // part name -> { wrap, img, part }
  const groups = {}; // path -> g
  const container = {}; // layer -> inner group (char-space layers get the body transform)
  for (const name of ['body', 'head', 'arms']) container[name] = el('g', {}, layers[name]);
  const armLine = el('g', {}, container.arms);
  const armFill = el('g', {}, container.arms);
  const bowRoot = el('g', {}, layers.bow);
  const arrowG = el('g', { id: 'arrow' }, layers.arrow);
  const stuckW = el('g', { class: 'stuckw' }, arrowG);
  const paws = { bow: el('g', {}, layers.paws), draw: el('g', {}, layers.paws) };
  const shadow = el('ellipse', { cx: m.markers.neck[0], cy: m.footY ?? 250, rx: 42, ry: 6, fill: 'var(--shadow, rgba(30,40,30,.22))' }, null);
  if (m.shadow) { // soft contact shadow: a radial gradient that follows the ellipse as the hop shrinks it
    const g = el('radialGradient', { id: 'rigShadow' }, defs);
    for (const [o, a] of [[0, 0.95], [0.55, 0.62], [1, 0]]) el('stop', { offset: o, 'stop-color': m.shadow.color, 'stop-opacity': a * (m.shadow.strength ?? 1) }, g);
    shadow.setAttribute('fill', 'url(#rigShadow)');
    shadow.setAttribute('ry', m.shadow.ry ?? 8);
  }
  container.body.appendChild(shadow);

  const urlOf = (p) => new URL(p.file, m._base).href;
  const hrefFor = (p) => (p.theme && p.theme !== themeNow ? '' : urlOf(p));
  const rootFor = (p) => {
    if (p.container === 'body') return container.body;
    if (p.container === 'head') return container.head;
    if (p.container === 'arms') return container.arms;
    if (p.container === 'bow') return bowRoot;
    if (p.container === 'paws') return paws[p.paw ? 'bow' : 'bow'];
    if (p.container === 'arrow') return p.role === 'flight' ? arrowG : p.role === 'stuck' ? stuckW : layers.board;
    return layers[p.container];
  };

  // ---- create nodes
  for (const [name, p] of Object.entries(m.parts)) {
    const img = el('image', { href: hrefFor(p), preserveAspectRatio: 'none' });
    if (name === 'bird_sheet') continue;
    const wrap = el('g', {});
    wrap.appendChild(img);
    nodes[name] = { wrap, img, part: p, name };
    if (p.joinFix) {
      // Seam fix: the sprite is drawn twice. Pass 1 draws it whole (contour included). Pass 2 draws only its
      // interior (alpha eroded by the contour width), above every segment's pass 1. Overlapping joints then show
      // one continuous contour on the outside and no contour line across the inside.
      const wrap2 = el('g', {});
      const img2 = el('image', { href: urlOf(p), preserveAspectRatio: 'none' }, wrap2);
      nodes[name].wrap2 = wrap2;
      nodes[name].img2 = img2;
      nodes[name].filter = el('filter', { id: `rigErode_${name}`, x: '-10%', y: '-10%', width: '120%', height: '120%', primitiveUnits: 'userSpaceOnUse' }, defs);
      el('feMorphology', { in: 'SourceAlpha', operator: 'erode', radius: p.joinFix, result: 'e' }, nodes[name].filter);
      el('feComposite', { in: 'SourceGraphic', in2: 'e', operator: 'in' }, nodes[name].filter);
      img2.setAttribute('filter', `url(#rigErode_${name})`);
    }
    if (p.role === 'flight') wrap.setAttribute('class', 'flight');
    if (p.role === 'stuck') wrap.setAttribute('class', 'stuckimg');
  }
  // bird: a sprite strip shown one cell at a time
  const birdPart = m.parts.bird_sheet;
  const birdWrap = el('g', { id: 'bird' });
  const birdSvg = el('svg', { x: -20, y: -28, width: 40, height: 40, viewBox: '0 0 40 40', overflow: 'hidden' }, birdWrap);
  const birdImg = el('image', { href: birdPart ? urlOf(birdPart) : '', width: 200, height: 40, preserveAspectRatio: 'none' }, birdSvg);

  const sorted = (arr) => arr.sort((a, b) => a.z - b.z);
  function partEntries(pred) {
    return Object.values(nodes).filter((n) => pred(n.part)).map((n) => ({ z: n.part.z ?? 0, el: n.wrap, n }));
  }

  // ---- place static + grouped parts in z order
  function arrange() {
    // group tree
    for (const g of Object.values(groups)) g.remove();
    for (const k of Object.keys(groups)) delete groups[k];
    const ensure = (path, layerEl) => {
      if (groups[path]) return groups[path];
      const g = el('g', { 'data-group': path });
      groups[path] = g;
      return g;
    };
    const bucket = new Map(); // parent element -> [{z, el}]
    const push = (parent, z, e) => {
      if (!bucket.has(parent)) bucket.set(parent, []);
      bucket.get(parent).push({ z, el: e });
    };
    const gz = {}; // group path -> min z
    for (const n of Object.values(nodes)) {
      const p = n.part;
      if (p.container === 'env' || p.container === 'stand' || p.container === 'board' || p.container === 'arms' || p.container === 'paws' || p.container === 'bow' || p.container === 'arrow' || p.container === 'fx') continue;
      if (p.group) {
        let acc = '';
        const parts = p.group.split('/');
        for (let i = 0; i < parts.length; i++) {
          acc = acc ? `${acc}/${parts[i]}` : parts[i];
          ensure(acc);
          gz[acc] = Math.min(gz[acc] ?? 1e9, p.z ?? 0);
        }
      }
    }
    for (const n of Object.values(nodes)) {
      const p = n.part;
      if (['env', 'stand', 'board', 'fx'].includes(p.container) || p.role === 'hole') continue;
      if (['arms', 'paws', 'bow', 'arrow'].includes(p.container)) continue;
      if (p.group) push(groups[p.group], p.z ?? 0, n.wrap);
      else push(rootFor(p), p.z ?? 0, n.wrap);
    }
    for (const path of Object.keys(groups)) {
      const parent = path.includes('/') ? groups[path.slice(0, path.lastIndexOf('/'))] : rootFor({ container: path === 'tail' ? 'body' : 'head' });
      push(parent, gz[path], groups[path]);
    }
    for (const [parent, list] of bucket) {
      for (const c of sorted(list)) parent.appendChild(c.el);
    }
    // simple containers
    const flat = (cont, pred, parent) => {
      for (const c of sorted(partEntries(pred))) parent.appendChild(c.el);
    };
    flat('env', (p) => p.container === 'env', layers.env);
    flat('stand', (p) => p.container === 'stand', layers.stand);
    flat('board', (p) => p.container === 'board', layers.board);
    layers.bird.appendChild(birdWrap);
    for (const c of sorted(partEntries((p) => p.container === 'arms'))) {
      armLine.appendChild(c.n.wrap);
      if (c.n.wrap2) armFill.appendChild(c.n.wrap2);
    }
    flat('bow', (p) => p.container === 'bow', bowRoot);
    flat('arrow', (p) => p.container === 'arrow' && p.role === 'flight', arrowG);
    flat('stuck', (p) => p.container === 'arrow' && p.role === 'stuck', stuckW);
    if (!stuckW.parentNode || stuckW.parentNode !== arrowG) arrowG.appendChild(stuckW);
    const hole = nodes.arrow_hole;
    if (hole) layers.board.appendChild(hole.wrap);
    flat('fx', (p) => p.container === 'fx', layers.fx);
    // reorder layer groups
    for (const name of m.layers) root.appendChild(layers[name]);
    // paws variants
    for (const side of ['bow', 'draw']) paws[side].replaceChildren();
  }

  // paw variants live in both hand groups as clones
  const pawEls = { bow: {}, draw: {} };
  function buildPaws() {
    for (const side of ['bow', 'draw']) {
      paws[side].replaceChildren();
      pawEls[side] = {};
      for (const n of Object.values(nodes)) {
        if (!n.part.paw) continue;
        const wrap = el('g', { display: 'none' });
        const img = el('image', { href: urlOf(n.part), preserveAspectRatio: 'none' });
        wrap.appendChild(img);
        paws[side].appendChild(wrap);
        pawEls[side][n.part.paw] = { wrap, img, part: n.part };
      }
    }
  }

  // ---- static transforms (pos, pivot, scale, rot, visibility, image size)
  function sync() {
    for (const n of Object.values(nodes)) {
      const p = n.part;
      const sc = p.scale ?? 1;
      n.img.setAttribute('width', p.size[0] / U);
      n.img.setAttribute('height', p.size[1] / U);
      n.img.setAttribute('x', -p.pivot[0] / U);
      n.img.setAttribute('y', -p.pivot[1] / U);
      n.img.setAttribute('href', hrefFor(p));
      if (n.img2) {
        for (const [k, v] of Object.entries({ width: p.size[0] / U, height: p.size[1] / U, x: -p.pivot[0] / U, y: -p.pivot[1] / U, href: urlOf(p) })) n.img2.setAttribute(k, v);
        n.filter.firstChild.setAttribute('radius', p.joinFix);
        n.wrap2.setAttribute('display', p.visible === false ? 'none' : '');
      }
      n.wrap.setAttribute('display', p.visible === false ? 'none' : '');
      if (p.css) n.wrap.style.cssText = p.css;
      const pos = p.anchor && m.markers[p.anchor] ? m.markers[p.anchor] : p.pos;
      const dynamic = ['arms', 'paws'].includes(p.container) || ['limbUpper', 'limbLower'].includes(p.role);
      if (['flight', 'stuck'].includes(p.role)) n.wrap.setAttribute('transform', `rotate(${p.rot ?? 0}) scale(${sc})`);
      else if (!dynamic && p.role !== 'hole') n.wrap.setAttribute('transform', `translate(${pos[0]} ${pos[1]}) rotate(${p.rot ?? 0}) scale(${sc})`);
    }
    arrange();
    buildPaws();
    const bp = m.parts.bird_sheet;
    if (bp) birdWrap.setAttribute('transform', `translate(${bp.pos[0]} ${bp.pos[1]}) scale(${bp.scale ?? 1})`);
    // group pivots are applied per frame by apply(); layers keep their static order
  }
  sync();

  // ---- face sets
  const faceSets = { eye: {}, brow: {}, mouth: {}, extra: {} };
  for (const n of Object.values(nodes)) {
    const f = n.part.face;
    if (!f) continue;
    if (f === 'extra') faceSets.extra[n.name.replace('face_', '')] = n;
    else faceSets[f][n.name.replace(`face_${f}_`, '')] = n;
  }
  const faceNow = { eye: '', brow: '', mouth: '' };

  const bow = { rot: 0 };
  const strG = el('path', { fill: 'none', stroke: m.bow.outline ?? 'var(--line, #2a1913)', 'stroke-width': m.bow.outlineW ?? 3.4, 'stroke-linecap': 'round' }, bowRoot);
  const strP = el('path', { fill: 'none', stroke: m.bow.string, 'stroke-width': m.bow.stringW ?? 1.7, 'stroke-linecap': 'round' }, bowRoot);

  const armNodes = (side) => ({ upper: nodes[`arm_${side}_upper`], fore: nodes[`arm_${side}_fore`] });
  const debug = el('g', { 'data-debug': '1', display: 'none', 'pointer-events': 'none' }, root);

  function placeBone(node, from, to) {
    if (!node) return;
    const p = node.part;
    const a = deg(Math.atan2(to.y - from.y, to.x - from.x));
    const t = `translate(${from.x.toFixed(2)} ${from.y.toFixed(2)}) rotate(${(a + (p.rot ?? 0)).toFixed(2)}) scale(${p.scale ?? 1})`;
    node.wrap.setAttribute('transform', t);
    node.wrap2?.setAttribute('transform', t);
  }

  /**
   * Applies a pose. Coordinates marked "stage" are in the 400x330 stage space.
   * pose: { body:{x,y}, rot:{head,ear,feather,tail}, face:{eye,brow,mouth,look:{x,y},extras:{name:{o,dy}}},
   *         bow:{x,y,rot,draw,wob}, hand:{bow:{x,y}, draw:{x,y}} (stage), paw:{bow,draw,bowRot,drawRot} }
   */
  function apply(pose) {
    const b = pose.body ?? { x: 0, y: 0 };
    const tf = `translate(${(ox + b.x).toFixed(2)} ${(oy + b.y).toFixed(2)})`;
    for (const k of ['body', 'head', 'arms']) container[k].setAttribute('transform', tf);
    // groups
    const r = pose.rot ?? {};
    const angleOf = { head: r.head ?? 0, 'head/ear': r.ear ?? 0, 'head/feather': r.feather ?? 0, tail: r.tail ?? 0 };
    for (const [path, g] of Object.entries(groups)) {
      const mk = m.markers[GROUP_MARKER[path] ?? 'neck'];
      g.setAttribute('transform', `rotate(${(angleOf[path] ?? 0).toFixed(2)} ${mk[0]} ${mk[1]})`);
    }
    // face
    const f = pose.face ?? {};
    for (const k of ['eye', 'brow', 'mouth']) {
      const want = f[k] ?? Object.keys(faceSets[k])[0];
      if (want !== faceNow[k]) {
        for (const [name, n] of Object.entries(faceSets[k])) n.wrap.style.display = name === want ? '' : 'none';
        faceNow[k] = want;
      }
    }
    const look = f.look ?? { x: 0, y: 0 };
    for (const [name, n] of Object.entries(faceSets.eye)) {
      const mk = m.markers.eye;
      n.wrap.setAttribute('transform', `translate(${(mk[0] + look.x * 0.5).toFixed(2)} ${(mk[1] + look.y * 0.5).toFixed(2)}) rotate(${n.part.rot ?? 0}) scale(${n.part.scale ?? 1})`);
    }
    for (const [name, n] of Object.entries(faceSets.extra)) {
      const ex = f.extras?.[name] ?? { o: 0, dy: 0 };
      const mk = m.markers[n.part.anchor] ?? n.part.pos;
      n.wrap.setAttribute('transform', `translate(${mk[0]} ${(mk[1] + (ex.dy ?? 0)).toFixed(2)}) rotate(${((n.part.rot ?? 0) + (ex.r ?? 0)).toFixed(2)}) scale(${n.part.scale ?? 1})`);
      n.wrap.setAttribute('opacity', ex.o ?? 0);
      n.wrap.style.display = (ex.o ?? 0) > 0.01 ? '' : 'none';
    }
    // bow
    const bw = pose.bow ?? { x: 154, y: 160, rot: 0, draw: 0, wob: 0 };
    bowRoot.setAttribute('transform', `translate(${bw.x.toFixed(2)} ${bw.y.toFixed(2)}) rotate(${bw.rot.toFixed(2)})`);
    const flex = m.bow.flexDeg * (bw.draw ?? 0);
    const up = nodes.bow_limb_upper;
    const lo = nodes.bow_limb_lower;
    if (up) up.wrap.setAttribute('transform', `translate(${up.part.pos[0]} ${up.part.pos[1]}) rotate(${(-flex + (up.part.rot ?? 0)).toFixed(2)}) scale(${up.part.scale ?? 1})`);
    if (lo) lo.wrap.setAttribute('transform', `translate(${lo.part.pos[0]} ${lo.part.pos[1]}) rotate(${(flex + (lo.part.rot ?? 0)).toFixed(2)}) scale(${lo.part.scale ?? 1})`);
    const rotPt = (jp, np, a) => {
      const c = Math.cos(a * D2R);
      const s = Math.sin(a * D2R);
      return [jp[0] + np[0] * c - np[1] * s, jp[1] + np[0] * s + np[1] * c];
    };
    const nu = rotPt(m.bow.jointUpper, m.bow.notchUpper, -flex);
    const nl = rotPt(m.bow.jointLower, m.bow.notchLower, flex);
    const nx = m.bow.nockRest - m.bow.drawPx * (bw.draw ?? 0);
    const ny = (bw.wob ?? 0) * 5;
    const sd = `M${nu[0].toFixed(1)},${nu[1].toFixed(1)} L${nx.toFixed(1)},${ny.toFixed(1)} L${nl[0].toFixed(1)},${nl[1].toFixed(1)}`;
    strG.setAttribute('d', sd);
    strP.setAttribute('d', sd);
    strG.parentNode.appendChild(strG);
    strG.parentNode.appendChild(strP);

    // arms (stage targets -> character space)
    const toLocal = (p) => ({ x: p.x - ox - b.x, y: p.y - oy - b.y });
    const hands = pose.hand ?? {};
    const out = {};
    for (const side of ['bow', 'draw']) {
      const sh = { x: m.markers[side === 'bow' ? 'shoulderBow' : 'shoulderDraw'][0], y: m.markers[side === 'bow' ? 'shoulderBow' : 'shoulderDraw'][1] };
      const tgt = toLocal(hands[side] ?? { x: ox + sh.x + 30, y: oy + sh.y });
      let sol = ik(sh, tgt, m.bones.upper, m.bones.fore, 1);
      if (side === 'draw') {
        const alt = ik(sh, tgt, m.bones.upper, m.bones.fore, -1);
        if (alt.elbow.x < sol.elbow.x) sol = alt;
      }
      const an = armNodes(side);
      placeBone(an.upper, sh, sol.elbow);
      placeBone(an.fore, sol.elbow, sol.hand);
      out[side] = { sh, elbow: sol.elbow, hand: sol.hand };
      // paw at the hand (stage space)
      const want = pose.paw?.[side] ?? (side === 'bow' ? 'grip' : 'relaxed');
      const prot = pose.paw?.[`${side}Rot`] ?? 0;
      for (const [k, pe] of Object.entries(pawEls[side])) pe.wrap.setAttribute('display', k === want ? '' : 'none');
      const pe = pawEls[side][want];
      if (pe) {
        const hx = sol.hand.x + ox + b.x;
        const hy = sol.hand.y + oy + b.y;
        // `follow` paws trail their cuff back along the forearm; others use the pose's own rotation
        const fa = deg(Math.atan2(sol.hand.y - sol.elbow.y, sol.hand.x - sol.elbow.x));
        const pr = pe.part.follow ? fa + prot * (pe.part.followBias ?? 0) : prot;
        pe.wrap.setAttribute('transform', `translate(${hx.toFixed(2)} ${hy.toFixed(2)}) rotate(${(pr + (pe.part.rot ?? 0)).toFixed(2)}) scale(${pe.part.scale ?? 1})`);
        pe.img.setAttribute('width', pe.part.size[0] / U);
        pe.img.setAttribute('height', pe.part.size[1] / U);
        pe.img.setAttribute('x', -pe.part.pivot[0] / U);
        pe.img.setAttribute('y', -pe.part.pivot[1] / U);
      }
    }
    pose._joints = out;
    // shadow follows ground
    shadow.setAttribute('transform', `translate(0 ${-b.y})`);
    if (pose.shadow) {
      shadow.setAttribute('rx', pose.shadow.rx * (m.shadow?.widen ?? 1));
      shadow.setAttribute('opacity', pose.shadow.o);
    }
    // debug skeleton
    if (debug.getAttribute('display') !== 'none') drawDebug(out, tf);
  }

  function drawDebug(j, tf) {
    debug.replaceChildren();
    const g = el('g', { transform: tf }, debug);
    for (const side of ['bow', 'draw']) {
      const q = j[side];
      el('path', { d: `M${q.sh.x},${q.sh.y} L${q.elbow.x},${q.elbow.y} L${q.hand.x},${q.hand.y}`, fill: 'none', stroke: '#00d0ff', 'stroke-width': 0.8 }, g);
      for (const p of [q.sh, q.elbow, q.hand]) el('circle', { cx: p.x, cy: p.y, r: 1.8, fill: '#ff00aa' }, g);
    }
    for (const [name, mk] of Object.entries(m.markers)) el('circle', { cx: mk[0], cy: mk[1], r: 1.2, fill: '#ffd000' }, g);
  }

  // sets without a painted arrow hole get a small code-drawn one
  let holeNode = null;
  function holeFallback() {
    if (holeNode) return holeNode;
    const wrap = el('g', { display: 'none' }, layers.board);
    el('ellipse', { rx: 4.2, ry: 3.4, fill: '#2a1913', opacity: 0.85 }, wrap);
    el('ellipse', { rx: 4.2, ry: 3.4, fill: 'none', stroke: 'rgba(0,0,0,.35)', 'stroke-width': 1 }, wrap);
    holeNode = { wrap };
    return holeNode;
  }

  return {
    m, layers, groups, nodes, bowRoot, arrowG, stuckW, birdWrap, birdSvg, shadow, debug, faceSets,
    apply, sync,
    /** Switches day/night. Resolves once that theme's images are ready, so the page can swap without a blank frame. */
    async setTheme(t) {
      themeNow = t;
      const own = Object.values(nodes).filter((n) => n.part.theme === t);
      await Promise.all(own.map((n) => { const i = new Image(); i.src = urlOf(n.part); return i.decode().catch(() => {}); }));
      if (themeNow !== t) return false;
      for (const n of own) n.img.setAttribute('href', urlOf(n.part));
      wash?.setAttribute('display', t === 'night' ? '' : 'none');
      return true;
    },
    setDebug(on) { debug.setAttribute('display', on ? '' : 'none'); },
    setBirdFrame(i) { birdSvg.setAttribute('viewBox', `${clamp(Math.round(i), 0, 4) * 40} 0 40 40`); },
    placeHole(x, y, on) {
      const h = nodes.arrow_hole ?? holeFallback();
      if (!h) return;
      h.wrap.setAttribute('display', on ? '' : 'none');
      h.wrap.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${h.part?.rot ?? 0}) scale(${h.part?.scale ?? 1})`);
    },
    setStuckAngle(a) { stuckW.setAttribute('transform', `translate(-6 0) rotate(${(-a).toFixed(2)})`); },
  };
}

/** Handy named poses for the calibration tool. Stage coordinates. */
export function presetPose(name, t = 0) {
  const G = { x: 154, y: 160 };
  const base = { body: { x: 0, y: 0 }, rot: { head: 0, ear: 0, feather: 0, tail: 0 }, face: { eye: 'open', brow: 'neutral', mouth: 'flat', look: { x: 0, y: 0 }, extras: {} }, bow: { x: G.x, y: G.y, rot: 0, draw: 0, wob: 0 }, hand: { bow: { ...G }, draw: { x: G.x - 6, y: G.y } }, paw: { bow: 'grip', draw: 'hook', bowRot: 0, drawRot: 0 } };
  if (name === 'draw') return { ...base, face: { ...base.face, eye: 'focus', brow: 'focus', mouth: 'press' }, bow: { ...base.bow, draw: 1 }, hand: { bow: { ...G }, draw: { x: G.x - 50, y: G.y } }, rot: { ...base.rot, head: -2 } };
  if (name === 'cheer') return { ...base, body: { x: 0, y: -14 }, face: { ...base.face, eye: 'happy', brow: 'happy', mouth: 'grin', extras: {} }, bow: { x: 150, y: 100, rot: -62, draw: 0, wob: 0 }, hand: { bow: { x: 150, y: 100 }, draw: { x: 94, y: 96 } }, paw: { bow: 'grip', draw: 'open', bowRot: -62, drawRot: 0 }, rot: { ...base.rot, head: -5 } };
  if (name === 'droop') return { ...base, body: { x: 2, y: 3 }, face: { ...base.face, eye: 'sad', brow: 'sad', mouth: 'frown' }, bow: { x: 136, y: 222, rot: 62, draw: 0, wob: 0 }, hand: { bow: { x: 136, y: 222 }, draw: { x: 96, y: 206 } }, paw: { bow: 'grip', draw: 'relaxed', bowRot: 62, drawRot: 0 }, rot: { ...base.rot, head: 9 } };
  if (name === 'facepalm') return { ...base, face: { ...base.face, eye: 'squeeze', brow: 'sad', mouth: 'wobble', extras: { sweat_drop: { o: 1, dy: 10 } } }, bow: { x: 138, y: 226, rot: 70, draw: 0, wob: 0 }, hand: { bow: { x: 138, y: 226 }, draw: { x: 100, y: 142 } }, paw: { bow: 'grip', draw: 'flat', bowRot: 70, drawRot: 0 }, rot: { ...base.rot, head: -7 } };
  if (name === 'sweep') { // draw hand sweeps through its full range: seam test
    const a = t * Math.PI * 2;
    return { ...base, face: { ...base.face, eye: 'focus', brow: 'focus', mouth: 'press' }, bow: { ...base.bow, draw: 0.5 + 0.5 * Math.sin(a) }, hand: { bow: { x: G.x + 8 * Math.sin(a * 2), y: G.y + 22 * Math.cos(a) }, draw: { x: 104 + 40 * (0.5 + 0.5 * Math.cos(a)), y: 150 + 70 * Math.sin(a * 0.5 + 1) } } };
  }
  return base;
}
