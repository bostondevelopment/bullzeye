// Pose logic for Bully, ported from concept A (a-mascot.html) so the image rig behaves the same way.
// It maps the harness timeline context to a rig pose. No drawing happens here.
import { clamp, D2R, easeOut, lerp } from '../harness.js';

const BROW = { blink: 'neutral' };

function reactPose(c, G, F) {
  // F maps a point authored for the unscaled character into the current layout
  const mix = (from, x, y, r) => {
    const t = F(x, y);
    return { x: lerp(from.x, t.x, r), y: lerp(from.y, t.y, r) };
  };
  const s = c.sinceImpact;
  const id = c.tier.id;
  const o = { e: 'open', b: 'neutral', m: 'flat', hop: 0, headRot: 0, bowPos: null, bowRot: null, drawHand: null, tail: 0, sweat: 0, bodyY: 0, lean: 0, paw: 'relaxed', fx: {} };
  if (s < 0) return o;
  const beat = s < 130;
  // reaction effects, painted extras that only sets with the matching parts show. o: opacity, dy: drop in u, r: degrees
  const fade = (from, to, out) => clamp((s - from) / (to - from)) * (out ? 1 - clamp((s - out) / 350) : 1);
  if (id === 'bull') {
    o.e = beat ? 'wide' : 'happy'; o.b = beat ? 'wide' : 'happy'; o.m = beat ? 'o' : 'cheer'; o.paw = 'open';
    const j = Math.max(0, s - 100);
    o.hop = 22 * Math.abs(Math.sin(j / 170)) * Math.exp(-j / 900);
    const r = easeOut(clamp((s - 60) / 240));
    o.bowPos = mix(G, 150, 100, r); o.bowRot = lerp(c.aim / D2R, -62, r);
    o.drawHand = mix(c.nock, 94, 96, r);
    o.tail = 18 * Math.sin(s / 70); o.headRot = -5 * r;
    o.fx = { burst: { o: fade(120, 260, 1500) }, sparkle: { o: fade(220, 360, 1500) * (0.65 + 0.35 * Math.sin(s / 90)) } };
  } else if (id === 'inner') {
    o.e = beat ? 'wide' : 'open'; o.b = beat ? 'wide' : 'happy'; o.m = beat ? 'o' : 'grin';
    const j = Math.max(0, s - 100);
    o.hop = 8 * Math.abs(Math.sin(j / 150)) * Math.exp(-j / 500);
    const r = easeOut(clamp((s - 80) / 260));
    o.bowPos = mix(G, 146, 132, r); o.bowRot = lerp(c.aim / D2R, -35, r);
    o.drawHand = mix(c.nock, 90, 188, r);
    o.tail = 10 * Math.sin(s / 90);
    o.fx = { sparkle: { o: fade(260, 400, 1300) * (0.7 + 0.3 * Math.sin(s / 100)) } };
  } else if (id === 'strong') {
    o.e = beat ? 'wide' : 'open'; o.b = beat ? 'wide' : 'happy'; o.m = beat ? 'o' : 'smile';
    const r = easeOut(clamp((s - 100) / 300));
    o.hop = 4 * Math.abs(Math.sin(Math.max(0, s - 100) / 140)) * Math.exp(-s / 700);
    o.bowPos = mix(G, 146, 158, r); o.bowRot = lerp(c.aim / D2R, -10, r);
    o.drawHand = mix(c.nock, 92, 196, r);
    o.tail = 6 * Math.sin(s / 110);
  } else if (id === 'outer') {
    o.e = beat ? 'wide' : 'open'; o.b = beat ? 'wide' : 'neutral'; o.m = beat ? 'o' : 'smirk';
    const r = easeOut(clamp((s - 100) / 360));
    o.bowPos = mix(G, 142, 188, r); o.bowRot = lerp(c.aim / D2R, 18, r);
    o.drawHand = mix(c.nock, 94, 202, r);
    o.headRot = 3 * r;
  } else if (id === 'edge') {
    o.e = beat ? 'wide' : 'sad'; o.b = beat ? 'wide' : 'sad'; o.m = beat ? 'o' : 'frown';
    const r = easeOut(clamp((s - 120) / 420));
    o.bowPos = mix(G, 136, 222, r); o.bowRot = lerp(c.aim / D2R, 62, r);
    o.drawHand = mix(c.nock, 96, 206, r);
    o.headRot = 9 * r; o.bodyY = 3 * r; o.tail = -10 * r; o.lean = 2 * r;
    o.sweat = clamp((s - 320) / 260);
  } else {
    o.e = beat ? 'wide' : 'squeeze'; o.b = beat ? 'wide' : 'sad'; o.m = beat ? 'o' : 'wobble'; o.paw = 'flat';
    const r = easeOut(clamp((s - 90) / 300));
    o.bowPos = mix(G, 138, 226, r); o.bowRot = lerp(c.aim / D2R, 70, r);
    o.drawHand = mix(c.nock, 100, 142, r);
    o.headRot = -7 * r; o.bodyY = 2 * r;
    o.sweat = clamp((s - 250) / 200);
    o.tail = -14 * r;
    o.fx = { tear: { o: fade(520, 760), dy: 5 * fade(520, 1400) }, stars: { o: fade(380, 560), r: s * 0.12 } };
  }
  return o;
}

/**
 * A set whose head or arms have other proportions can move the reaction targets: manifest.poses[tier] = { bow: [x, y], bowRot, draw: [x, y], eye }
 * (stage u, unscaled character) and manifest.poses.stars = 'sway' (the dizzy ring rocks instead of spinning). Timing is not affected.
 */
function retarget(o, c, G, F, poses) {
  const s = c.sinceImpact;
  const t = poses?.[c.tier.id];
  if (s < 0 || !poses) return o;
  if (t) {
    const r = easeOut(clamp((s - 80) / 280));
    const mix = (from, to) => { const q = F(to[0], to[1]); return { x: lerp(from.x, q.x, r), y: lerp(from.y, q.y, r) }; };
    if (t.bow) o.bowPos = mix(G, t.bow);
    if (t.bowRot !== undefined) o.bowRot = lerp(c.aim / D2R, t.bowRot, r);
    if (t.draw) o.drawHand = mix(c.nock, t.draw);
    if (t.eye && s >= 130) o.e = t.eye;
  }
  if (poses.stars === 'sway' && o.fx.stars) o.fx.stars.r = 9 * Math.sin(s / 170);
  return o;
}

/** Returns the per-frame hook. `extras` is called last with the context, for page-level overlays. */
export function makeFrame(rig, G, extras, layout = {}) {
  const k = layout.k ?? 1;
  const A = layout.anchor ?? { x: 100, y: 298 }; // stage point the character is scaled about (between its feet)
  const F = (x, y) => ({ x: A.x + k * (x - A.x), y: A.y + k * (y - A.y) });
  return function frame(c) {
    const T = c.t;
    const id = c.tier.id;
    const P = c.plan;
    let p = { e: 'open', b: 'neutral', m: 'flat', hop: 0, headRot: 0, bowPos: null, bowRot: null, drawHand: null, tail: 0, sweat: 0, bodyY: 0, lean: 0, paw: 'relaxed', fx: {} };
    const look = { x: 0, y: 0 };
    const breathe = c.reduced ? 0 : Math.sin(T / 320);
    if (c.phase === 'ready') {
      p.e = T % 2600 > 2480 ? 'blink' : 'open'; p.m = 'press';
      p.headRot = -2 * easeOut(clamp(T / 180));
    } else if (c.phase === 'draw' || c.phase === 'hold') {
      p.e = 'focus'; p.b = 'focus'; p.m = 'press'; p.headRot = -2;
      look.x = 1.4; look.y = c.hit.y > 150 ? 0.8 : -0.8;
      if (c.phase === 'hold' && !c.reduced) p.bodyY = 0.5 * Math.sin(T / 22);
    } else if (c.phase === 'flight') {
      p.e = 'focus'; p.b = 'focus'; p.m = 'press'; look.x = 1.8; look.y = c.hit.y > 150 ? 1.2 : -1.2; p.lean = 1.5;
    } else {
      p = retarget(reactPose(c, G, F), c, G, F, rig.m.poses);
      look.x = id === 'bull' ? 0 : 1;
    }
    // draw hand: at the nock, then a recoil, then the reaction target
    let dh;
    if (c.phase === 'ready' || c.phase === 'draw' || c.phase === 'hold') dh = { x: c.nock.x, y: c.nock.y };
    else {
      const full = { x: G.x - 50 * k * c.ca, y: G.y - 50 * k * c.sa };
      const rc = easeOut(clamp(c.sinceRelease / 110));
      const back = { x: full.x - 18 * k * rc, y: full.y + 4 * k * rc };
      if (c.phase === 'flight') dh = back;
      else {
        const target = p.drawHand ?? back;
        const bl = easeOut(clamp(c.sinceImpact / 380));
        dh = { x: lerp(back.x, target.x, bl), y: lerp(back.y, target.y, bl) };
      }
    }
    let gp = { x: G.x, y: G.y };
    let rot = c.aim / D2R;
    if (c.phase === 'flight' || c.phase === 'react') {
      const rec = Math.exp(-c.sinceRelease / 140) * 6 * k;
      gp = { x: G.x - rec * Math.cos(c.aim), y: G.y - rec * Math.sin(c.aim) };
      rot = c.aim / D2R - 5 * Math.exp(-c.sinceRelease / 130) * (c.reduced ? 0 : 1);
    }
    if (p.bowPos) { gp = p.bowPos; rot = p.bowRot; }
    const bodyY = k * (-p.hop + p.bodyY + (c.phase === 'ready' || c.phase === 'react' ? breathe * 0.7 : 0));
    const earRot = c.reduced ? 0 : (p.e === 'sad' ? 14 : p.e === 'happy' ? -10 : 0) + (p.e === 'wide' ? -12 : 0);
    const drawPhase = c.phase !== 'react';
    rig.apply({
      body: { x: p.lean * k, y: bodyY },
      rot: {
        head: p.headRot + (c.aim / D2R) * 0.5,
        ear: earRot,
        feather: c.reduced ? 0 : 3.5 * Math.sin(T / 210) + (c.phase === 'flight' ? -6 : 0),
        tail: c.reduced ? 0 : p.tail + 3 * Math.sin(T / 400),
      },
      face: { eye: p.e, brow: BROW[p.b] ?? p.b, mouth: p.m, look, extras: { sweat_drop: { o: p.sweat, dy: p.sweat * 14 }, ...p.fx } },
      bow: { x: gp.x + p.lean * k, y: gp.y, rot, draw: c.phase === 'react' ? 0 : c.d, wob: c.phase === 'react' ? 0 : c.wob },
      hand: { bow: { x: gp.x + p.lean * k, y: gp.y }, draw: dh },
      paw: { bow: 'grip', draw: drawPhase ? 'hook' : p.paw, bowRot: rot, drawRot: drawPhase ? c.aim / D2R : 0 },
      shadow: { rx: k * (42 - p.hop * 0.5), o: clamp(1 - p.hop / 60) },
    });
    // arrow sprite state
    const stuck = c.phase === 'react' && !P.miss && !P.ground;
    document.getElementById('arrow').classList.toggle('stuck', stuck);
    if (stuck) rig.setStuckAngle(Math.atan2(P.endT.y, P.endT.x) / D2R);
    rig.placeHole(P.hit.x, P.hit.y, c.sinceImpact >= 0 && !P.miss && !P.ground);
    // bird startles when the arrow arrives
    const fl = c.sinceRelease;
    const fly = clamp((fl - 150) / 700);
    const idle = c.reduced ? 0 : Math.sin(T / 260) * 0.6;
    const bp = rig.m.parts.bird_sheet.pos;
    const bx = bp[0] + 140 * fly;
    const by = bp[1] - 40 * fly - 22 * Math.sin(fly * Math.PI);
    rig.birdWrap.setAttribute('transform', fl > 150 ? `translate(${bx} ${by}) rotate(${-14 * fly})` : `translate(${bp[0]} ${bp[1] + idle})`);
    rig.setBirdFrame(fl > 150 ? 1 + (Math.floor(T / 55) % 4) : 0);
    rig.birdWrap.setAttribute('opacity', fly >= 1 ? 0 : 1);
    extras?.(c, { gp, rot });
  };
}
