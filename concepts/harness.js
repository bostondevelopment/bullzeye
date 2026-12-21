// Shared timeline engine for the three archery concepts. Concepts supply art and per-frame pose hooks.
const NS = 'http://www.w3.org/2000/svg';
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
export const easeOut = (t) => 1 - (1 - t) ** 3;
export const easeOutBack = (t) => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2;
export const D2R = Math.PI / 180;

export function el(name, attrs = {}, parent) {
  const e = document.createElementNS(NS, name);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}

/** Two-bone IK. Returns the elbow for a limb from `a` to `b`; `bend` is +1 or -1 to pick the side. */
export function ik(a, b, l1, l2, bend = 1) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = clamp(Math.hypot(dx, dy), 0.001, l1 + l2 - 0.5);
  const base = Math.atan2(dy, dx);
  const ang = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  const t = base + bend * ang;
  const hand = { x: a.x + Math.cos(base) * d, y: a.y + Math.sin(base) * d };
  return { elbow: { x: a.x + Math.cos(t) * l1, y: a.y + Math.sin(t) * l1 }, hand };
}

export const TIERS = [
  { id: 'bull', acc: 100, label: 'Bullseye!', verdict: 'Dead centre.', bonus: 50 },
  { id: 'inner', acc: 94, label: 'So close!', verdict: 'Inner ring.', bonus: 38 },
  { id: 'strong', acc: 82, label: 'Nice shot', verdict: 'A strong shot.', bonus: 24 },
  { id: 'outer', acc: 61, label: 'On the board', verdict: 'Outer ring.', bonus: 12 },
  { id: 'edge', acc: 34, label: 'Barely!', verdict: 'Scraped the edge.', bonus: 0 },
  { id: 'miss', acc: 6, label: 'Whoops…', verdict: 'Missed the board.', bonus: 0 },
];
export const tierOf = (acc) =>
  acc >= 100 ? 'bull' : acc >= 90 ? 'inner' : acc >= 75 ? 'strong' : acc >= 50 ? 'outer' : acc >= 25 ? 'edge' : 'miss';

// Accuracy to distance from the bullseye, as a fraction of the board radius. Each scoring tier owns a ring band.
const RTAB = [[100, 0], [90, 0.2], [75, 0.4], [50, 0.64], [25, 0.94], [24, 1.2], [0, 1.6]];
export function radiusFrac(acc) {
  for (let i = 0; i < RTAB.length - 1; i++) {
    const [a0, r0] = RTAB[i];
    const [a1, r1] = RTAB[i + 1];
    if (acc <= a0 && acc >= a1) return r0 + ((r1 - r0) * (a0 - acc)) / (a0 - a1);
  }
  return 1.6;
}
// Polar angle of the landing point in degrees (0 = right, -90 = up). Chosen per tier for composition.
const ANG = { bull: 0, inner: -125, strong: -35, outer: 70, edge: 150, miss: -62 };
const SHAKE = { bull: 5.5, inner: 4.2, strong: 3.4, outer: 2.6, edge: 1.8, miss: 0 };

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function mount(cfg) {
  const q = (s) => document.querySelector(s);
  const svg = q('#stage');
  const fx = q('#fx');
  const arrow = q('#arrow');
  const boardG = q('#boardG');
  const G = cfg.grip;
  const B = cfg.board;
  const L = cfg.arrowLen;
  const T = { ready: cfg.ready ?? 200, draw: cfg.draw ?? 480, hold: cfg.hold ?? 120, flight: cfg.flight ?? 340 };
  T.release = T.ready + T.draw + T.hold;
  const nockX = (d) => (cfg.nockRest ?? -6) - cfg.drawPx * d;
  const q2 = new URLSearchParams(location.search);

  const S = {
    tier: TIERS.find((t) => t.id === q2.get('tier')) || TIERS[2],
    dir: q2.get('dir') === 'down' ? -1 : 1,
    t: 0, playing: false, parts: [], hist: [], rand: rng(1), plan: null,
    reduced: q2.get('still') === '1' ? true : matchMedia('(prefers-reduced-motion: reduce)').matches,
    done: false, fired: {},
  };
  const trail = el('g', { class: 'trail' }, fx);
  const trailLines = Array.from({ length: 16 }, () => el('line', { 'stroke-linecap': 'round', opacity: 0 }, trail));
  const layer = el('g', {}, fx);

  function makePlan() {
    const tier = S.tier;
    const rf = cfg.radiusFn ? cfg.radiusFn(tier.acc) : radiusFrac(tier.acc);
    const rad = rf * B.R;
    const ar = ANG[tier.id] * D2R;
    let hit = { x: B.cx + rad * Math.cos(ar), y: B.cy + S.dir * rad * Math.sin(ar) };
    if (tier.id === 'bull') hit = { x: B.cx + 0.6, y: B.cy + 0.4 };
    let miss = cfg.missFn ? cfg.missFn(rf, tier) : tier.id === 'miss';
    const ground = miss && S.dir < 0 && cfg.ground;
    if (ground) { hit = { x: cfg.ground.x, y: cfg.ground.y }; miss = false; }
    let aim = Math.atan2(hit.y - G.y, hit.x - G.x);
    const amax = (cfg.aimMax ?? 16) * D2R;
    aim = clamp(aim, -amax, amax);
    const c = Math.cos(aim);
    const s = Math.sin(aim);
    const lx = nockX(1) + L;
    const tip0 = { x: G.x + lx * c, y: G.y + lx * s };
    const d0 = { x: c, y: s };
    const se = { x: hit.x - tip0.x, y: hit.y - tip0.y };
    const dist = Math.hypot(se.x, se.y);
    const phi = Math.acos(clamp((d0.x * se.x + d0.y * se.y) / dist, -1, 1));
    const sl = dist / (2 * Math.max(0.35, Math.cos(phi)));
    const C = { x: tip0.x + d0.x * sl, y: tip0.y + d0.y * sl };
    const endT = { x: hit.x - C.x, y: hit.y - C.y };
    const el2 = Math.hypot(endT.x, endT.y) || 1;
    endT.x /= el2;
    endT.y /= el2;
    S.rand = rng(7 + tier.acc);
    return { tier, hit, miss, ground, aim, tip0, C, endT, dist, flight: T.flight * (miss ? 1.45 : 1), uEnd: miss ? 1.9 : 1 };
  }
  const bez = (P, u) => {
    if (u > 1) return { x: P.hit.x + P.endT.x * (u - 1) * P.dist, y: P.hit.y + P.endT.y * (u - 1) * P.dist };
    const a = (1 - u) * (1 - u);
    const b = 2 * (1 - u) * u;
    const c = u * u;
    return { x: a * P.tip0.x + b * P.C.x + c * P.hit.x, y: a * P.tip0.y + b * P.C.y + c * P.hit.y };
  };
  const tang = (P, u) => {
    if (u >= 1) return Math.atan2(P.endT.y, P.endT.x);
    const a = 2 * (1 - u);
    const b = 2 * u;
    return Math.atan2(a * (P.C.y - P.tip0.y) + b * (P.hit.y - P.C.y), a * (P.C.x - P.tip0.x) + b * (P.hit.x - P.C.x));
  };

  function burst(o) {
    if (S.reduced) return;
    for (let i = 0; i < o.n; i++) {
      const a = o.dir + (S.rand() - 0.5) * o.spread;
      const v = o.speed * (0.45 + S.rand() * 0.75);
      const col = o.colors[Math.floor(S.rand() * o.colors.length)];
      const size = lerp(o.size[0], o.size[1], S.rand());
      let e;
      if (o.kind === 'rect') e = el('rect', { x: -size, y: -size / 2, width: size * 2, height: size, fill: col, rx: 0.6 }, layer);
      else if (o.kind === 'star') e = el('path', { d: `M0,${-size * 1.6} Q${size * 0.3},${-size * 0.3} ${size * 1.6},0 Q${size * 0.3},${size * 0.3} 0,${size * 1.6} Q${-size * 0.3},${size * 0.3} ${-size * 1.6},0 Q${-size * 0.3},${-size * 0.3} 0,${-size * 1.6}Z`, fill: col }, layer);
      else if (o.kind === 'dust') e = el('circle', { r: size, fill: col }, layer);
      else e = el('circle', { r: size, fill: col }, layer);
      S.parts.push({ e, x: o.x, y: o.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, rot: S.rand() * 360, vr: (S.rand() - 0.5) * 900, age: 0, life: o.life * (0.7 + S.rand() * 0.6), g: o.g, kind: o.kind, size, drag: o.drag ?? 0.9 });
    }
  }
  function ring(x, y, r0, r1, life, color, w) {
    if (S.reduced) return;
    const e = el('circle', { cx: x, cy: y, r: r0, fill: 'none', stroke: color, 'stroke-width': w }, layer);
    S.parts.push({ e, ring: true, r0, r1, age: 0, life, w });
  }
  const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const pal = (n) => cfg.palette?.[n]?.map((v) => (v.startsWith('--') ? css(v) : v)) ?? ['#fff'];

  function clearFx() {
    for (const p of S.parts) p.e.remove();
    S.parts = [];
    S.hist = [];
    for (const l of trailLines) l.setAttribute('opacity', 0);
  }

  function impactFx(P) {
    const { hit, tier } = P;
    const back = Math.atan2(-P.endT.y, -P.endT.x);
    if (tier.id === 'bull') {
      ring(hit.x, hit.y, 4, 54, 520, css('--gold') || '#e8b23a', 4);
      ring(hit.x, hit.y, 2, 80, 760, css('--fx2') || '#fff', 2);
      burst({ kind: 'rect', n: 26, x: hit.x, y: hit.y, dir: -Math.PI / 2, spread: Math.PI * 1.9, speed: 0.34, size: [2.2, 3.8], life: 900, g: 0.00055, colors: pal('confetti') });
      burst({ kind: 'star', n: 8, x: hit.x, y: hit.y, dir: back, spread: Math.PI * 2, speed: 0.22, size: [2, 3.4], life: 640, g: 0.0001, colors: pal('spark') });
    } else if (tier.id !== 'miss' && !P.ground) {
      const k = { inner: 1, strong: 0.9, outer: 0.75, edge: 0.6 }[tier.id];
      ring(hit.x, hit.y, 3, 18 + 14 * k, 360, css('--fx2') || '#fff', 2.5);
      burst({ kind: 'rect', n: Math.round(11 * k), x: hit.x, y: hit.y, dir: back, spread: 1.7, speed: 0.2 * k + 0.08, size: [1.6, 2.8], life: 520, g: 0.0007, colors: pal('chips') });
      burst({ kind: 'dust', n: 4, x: hit.x, y: hit.y, dir: back, spread: 1.2, speed: 0.05, size: [3, 5], life: 480, g: -0.00004, colors: pal('dust'), drag: 0.94 });
      if (tier.id === 'inner') burst({ kind: 'star', n: 4, x: hit.x, y: hit.y, dir: back, spread: 2.4, speed: 0.16, size: [1.8, 2.6], life: 520, g: 0.0001, colors: pal('spark') });
    }
  }

  const base = () => ({ t: 0, phase: 'ready', d: 0, wob: 0, aim: 0, nock: { x: 0, y: 0 }, tier: S.tier, dir: S.dir, sinceImpact: -1, sinceRelease: -1, hit: null, reduced: S.reduced });
  let ctx = base();

  function render() {
    const P = S.plan;
    const t = S.t;
    const c = base();
    c.t = t;
    c.tier = S.tier;
    c.aim = P.aim;
    c.hit = P.hit;
    c.plan = P;
    c.reduced = S.reduced;
    const tImpact = T.release + P.flight;
    c.sinceRelease = t >= T.release ? t - T.release : -1;
    c.sinceImpact = t >= tImpact ? t - tImpact : -1;
    if (t < T.ready) { c.phase = 'ready'; c.d = 0; c.wob = 0; }
    else if (t < T.ready + T.draw) { c.phase = 'draw'; c.d = easeInOut((t - T.ready) / T.draw); c.wob = 0; }
    else if (t < T.release) { c.phase = 'hold'; c.d = 1; c.wob = 0.1 * Math.sin(t / 17) * clamp((t - T.ready - T.draw) / 60); }
    else if (t < tImpact) { c.phase = 'flight'; c.d = 0; c.wob = Math.exp(-c.sinceRelease / 70) * Math.cos(c.sinceRelease / 13); }
    else { c.phase = 'react'; c.d = 0; c.wob = Math.exp(-(t - T.release) / 70) * Math.cos((t - T.release) / 13); }
    const ca = Math.cos(P.aim);
    const sa = Math.sin(P.aim);
    c.nock = { x: G.x + nockX(c.d) * ca, y: G.y + nockX(c.d) * sa };
    c.ca = ca; c.sa = sa;

    // board shake
    let rot = 0;
    let dx = 0;
    if (c.sinceImpact >= 0 && !P.miss && !P.ground && !S.reduced) {
      const s = c.sinceImpact;
      const amp = SHAKE[P.tier.id];
      rot = amp * Math.exp(-s / 150) * Math.sin(s / 17);
      dx = amp * 0.35 * Math.exp(-s / 120) * Math.cos(s / 17);
    }
    const bt = `translate(${dx.toFixed(2)},0) rotate(${rot.toFixed(2)} ${B.cx} ${B.cy + B.R * (cfg.pivot ?? 1.05)})`;
    // arrow
    let tr;
    if (c.phase === 'flight') {
      const x = c.sinceRelease / P.flight;
      const u = (1 - (1 - x) ** 1.7) * P.uEnd;
      const p = bez(P, u);
      const ang = tang(P, u) + (S.reduced ? 0 : 0.035 * Math.sin(c.sinceRelease / 18) * (1 - x));
      tr = `translate(${p.x.toFixed(2)},${p.y.toFixed(2)}) rotate(${(ang / D2R).toFixed(2)}) scale(${lerp(1, cfg.endScale ?? 1, easeOut(Math.min(1, x * 1.15))).toFixed(3)})`;
      S.hist.push({ x: p.x, y: p.y, a: ang, t });
      if (!S.reduced && P.miss && !S.fired.whoosh && u > 1) { S.fired.whoosh = 1; }
    } else if (c.phase === 'react') {
      if (P.miss) {
        const p = bez(P, P.uEnd);
        tr = `translate(${p.x.toFixed(2)},${p.y.toFixed(2)}) rotate(${(tang(P, 2) / D2R).toFixed(2)})`;
        arrow.setAttribute('opacity', 0);
      } else {
        const s = c.sinceImpact;
        const k = S.reduced ? 1 : clamp(s / 110);
        const sx = lerp(1, P.ground ? (cfg.groundEmbed ?? 0.78) : (cfg.embed ?? 0.42), easeOut(k));
        const wob = S.reduced ? 0 : 7 * Math.exp(-s / 90) * Math.sin(s / 11);
        tr = `${P.ground ? '' : bt} translate(${P.hit.x.toFixed(2)},${P.hit.y.toFixed(2)}) rotate(${(Math.atan2(P.endT.y, P.endT.x) / D2R + wob).toFixed(2)}) scale(${(sx * (cfg.endScale ?? 1)).toFixed(3)},${cfg.endScale ?? 1})`;
      }
    } else {
      const lx = nockX(c.d) + L;
      tr = `translate(${(G.x + lx * ca).toFixed(2)},${(G.y + lx * sa).toFixed(2)}) rotate(${(P.aim / D2R).toFixed(2)})`;
    }
    if (!(c.phase === 'react' && P.miss)) arrow.setAttribute('opacity', 1);
    arrow.classList.toggle('stuck', c.phase === 'react' && !P.miss);
    arrow.setAttribute('transform', tr);

    // trail
    const cut = t - 150;
    S.hist = S.hist.filter((h) => h.t >= cut);
    const pts = S.hist.map((h) => ({ x: h.x - Math.cos(h.a) * L * (cfg.endScale ?? 1) * 0.9, y: h.y - Math.sin(h.a) * L * (cfg.endScale ?? 1) * 0.9, age: (t - h.t) / 150 }));
    trailLines.forEach((ln, i) => {
      const a = pts[i];
      const b = pts[i + 1];
      if (S.reduced || !a || !b || c.phase !== 'flight') return ln.setAttribute('opacity', 0);
      ln.setAttribute('x1', a.x); ln.setAttribute('y1', a.y); ln.setAttribute('x2', b.x); ln.setAttribute('y2', b.y);
      ln.setAttribute('stroke', cfg.trailColor ?? 'var(--trail)');
      ln.setAttribute('stroke-width', lerp(0.6, cfg.trailW ?? 4.5, 1 - a.age));
      ln.setAttribute('opacity', (1 - a.age) * 0.55);
    });

    // events
    if (c.phase === 'react' && !S.fired.impact) {
      S.fired.impact = 1;
      if (!P.miss) impactFx(P);
      if (P.ground) burst({ kind: 'dust', n: 6, x: P.hit.x, y: P.hit.y, dir: -Math.PI / 2, spread: 2.4, speed: 0.07, size: [3, 6], life: 600, g: -0.00003, colors: pal('dust'), drag: 0.94 });
    }
    boardG.setAttribute('transform', bt);
    cfg.hooks.frame(c);

    // caption + score
    const capOn = c.sinceImpact >= (S.reduced ? 0 : 160);
    q('#caption').textContent = S.tier.label;
    q('#caption').classList.toggle('on', capOn);
    const sc = q('#score');
    const sk = S.reduced ? 1 : clamp((c.sinceImpact - 300) / 420);
    sc.classList.toggle('off', c.sinceImpact < (S.reduced ? 0 : 300));
    const total = S.tier.acc + S.tier.bonus;
    q('#scoreNum').textContent = `+${Math.round(total * easeOut(sk))}`;
    q('#scoreSub').textContent = `Accuracy ${S.tier.acc} · Crowd bonus ${S.tier.bonus}`;
    q('#verdict').textContent = S.tier.verdict;
    ctx = c;
  }

  function stepParts(dt) {
    for (const p of S.parts) {
      p.age += dt;
      const k = p.age / p.life;
      if (p.ring) {
        p.e.setAttribute('r', lerp(p.r0, p.r1, easeOut(clamp(k))));
        p.e.setAttribute('opacity', (1 - clamp(k)) * 0.9);
        p.e.setAttribute('stroke-width', Math.max(0.3, p.w * (1 - clamp(k))));
        continue;
      }
      p.vy += p.g * dt;
      const dr = p.drag ** (dt / 16);
      p.vx *= dr; p.vy *= p.kind === 'dust' ? dr : 1;
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt / 1000;
      const sc = p.kind === 'dust' ? 1 + k * 1.4 : 1 - 0.4 * k;
      p.e.setAttribute('transform', `translate(${p.x.toFixed(1)},${p.y.toFixed(1)}) rotate(${p.rot.toFixed(0)}) scale(${sc.toFixed(2)})`);
      p.e.setAttribute('opacity', p.kind === 'dust' ? 0.5 * (1 - k) : clamp((1 - k) * 2));
    }
    S.parts = S.parts.filter((p) => {
      if (p.age >= p.life) { p.e.remove(); return false; }
      return true;
    });
  }

  const end = () => T.release + S.plan.flight + 1000;
  function reset() { S.plan = makePlan(); S.t = 0; S.fired = {}; S.done = false; clearFx(); cfg.hooks.reset?.(); }
  function step(dt) {
    S.t += dt;
    stepParts(dt);
    render();
  }
  function seek(ms) {
    reset();
    render();
    for (let x = 0; x < ms; x += 8) step(8);
    q('#scrub').value = ms;
  }
  let raf = 0;
  let last = 0;
  function loop(now) {
    const dt = Math.min(34, now - last);
    last = now;
    step(dt);
    q('#scrub').value = Math.min(S.t, 2400);
    if (S.t < end()) raf = requestAnimationFrame(loop);
    else S.playing = false;
  }
  function play(tier) {
    cancelAnimationFrame(raf);
    if (tier) S.tier = tier;
    document.querySelectorAll('[data-tier]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.tier === S.tier.id));
    reset();
    if (S.reduced) { seek(end()); return; }
    render();
    S.playing = true;
    last = performance.now();
    raf = requestAnimationFrame(loop);
  }

  // controls
  const row = q('#tiers');
  for (const t of TIERS) {
    const b = document.createElement('button');
    b.className = 'sw';
    b.dataset.tier = t.id;
    b.textContent = `${t.acc}% ${t.label.replace(/[!…]/g, '')}`;
    b.onclick = () => play(t);
    row.appendChild(b);
  }
  q('#replay').onclick = () => play();
  const th = q('#theme');
  th.onclick = () => {
    const d = document.documentElement.dataset.theme === 'dark';
    document.documentElement.dataset.theme = d ? 'light' : 'dark';
    th.setAttribute('aria-pressed', !d);
    if (!S.playing) seek(S.t);
  };
  const dirB = q('#dir');
  dirB.onclick = () => { S.dir = -S.dir; dirB.setAttribute('aria-pressed', S.dir < 0); dirB.textContent = S.dir > 0 ? 'Guess too high' : 'Guess too low'; play(); };
  const rm = q('#reduce');
  rm.onclick = () => { S.reduced = !S.reduced; rm.setAttribute('aria-pressed', S.reduced); play(); };
  rm.setAttribute('aria-pressed', S.reduced);
  q('#scrub').max = 2400;
  q('#scrub').oninput = (e) => { cancelAnimationFrame(raf); S.playing = false; seek(Number(e.target.value)); };
  if (q2.get('theme') === 'dark') { document.documentElement.dataset.theme = 'dark'; th.setAttribute('aria-pressed', true); }
  if (S.dir < 0) { dirB.setAttribute('aria-pressed', true); dirB.textContent = 'Guess too low'; }

  window.__concept = { seek, play, TIERS, state: S };
  if (q2.has('t')) { document.querySelectorAll('[data-tier]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.tier === S.tier.id)); seek(Number(q2.get('t'))); }
  else play();
}
