// Generates the placeholder art set for the image-driven rig, cut from Concept A.
// Writes SVG sources, rasterises them at 3x to transparent PNG, and writes manifest.json.
// Usage: node scripts/make-rig-placeholders.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', 'concepts', 'rig');
const SRC = join(ROOT, 'art-src', 'placeholder');
const OUT = join(ROOT, 'art', 'placeholder');
mkdirSync(SRC, { recursive: true });
mkdirSync(OUT, { recursive: true });

const U = 3; // pixels per unit
const ORIGIN = [30, 50]; // prototype stage coords -> assembled-character coords
const P = {
  line: '#2a1913',
  fur: '#cf8f58',
  furD: '#b0713f',
  furL: '#e6b27c',
  muzzle: '#f3bca3',
  horn: '#f7edd3',
  hornD: '#dcc99c',
  tunic: '#2f7a5b',
  tunicD: '#235f46',
  tunicL: '#43936f',
  cap: '#276a50',
  belt: '#5d3a22',
  gold: '#f1b52e',
  hoof: '#3a251a',
  cream: '#f6ead0',
  wood: '#94603a',
  woodD: '#6e4426',
  verm: '#e2472b',
  amber: '#f4b72e',
  blue: '#4f93bf',
  ivory: '#f7f0dc',
  navy: '#243b57',
  straw: '#dcb868',
  strawD: '#b8923f',
};
const LN = (w = 3) => `stroke="${P.line}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
// Convert the prototype's `class="ln" style="stroke-width:X"` markup into explicit attributes.
const fix = (s) =>
  s
    .replace(/class="ln" style="stroke-width:([\d.]+)"/g, (_, w) => LN(w))
    .replace(/class="ln"/g, LN(3))
    .replaceAll('var(--line)', P.line)
    .replaceAll('var(--fur-d)', P.furD)
    .replaceAll('var(--fur-l)', P.furL)
    .replaceAll('var(--fur)', P.fur)
    .replaceAll('var(--muzzle)', P.muzzle)
    .replaceAll('var(--r4)', P.verm)
    .replaceAll('var(--r5)', P.amber)
    .replaceAll('var(--gold)', P.gold)
    .replaceAll('var(--cream)', P.cream);

const parts = []; // { name, container, box:[x,y,w,h], svg, pivot:[x,y] (same coords as box), pos:[x,y] assembled/space coords, ... }
const files = new Map();

/** box and pivot are in the drawing's own coordinates. pos is where the pivot sits in the destination space. */
function add(name, container, box, inner, pivot, pos, extra = {}) {
  const [x, y, w, h] = box;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${x} ${y} ${w} ${h}">${inner}</svg>`;
  files.set(name, { svg, w, h });
  parts.push({
    name,
    container,
    file: `${name}.png`,
    size: [w * U, h * U],
    pivot: [Math.round((pivot[0] - x) * U * 10) / 10, Math.round((pivot[1] - y) * U * 10) / 10],
    pos,
    scale: 1,
    rot: 0,
    z: 0,
    visible: true,
    ...extra,
  });
}
const toChar = (p) => [p[0] - ORIGIN[0], p[1] - ORIGIN[1]];
/** Add a part drawn in prototype stage coordinates; pivot given in the same coordinates. */
function addChar(name, container, box, inner, pivot, extra = {}) {
  add(name, container, box, inner, pivot, toChar(pivot), extra);
}

// ---------------------------------------------------------------- body ----
addChar(
  'tail',
  'body',
  [34, 240, 52, 64],
  `<path d="M78,246 C54,246 44,262 48,282" fill="none" ${LN(3)} stroke-width="11"/><path d="M78,246 C54,246 44,262 48,282" fill="none" stroke="${P.furD}" stroke-width="5" stroke-linecap="round"/><path d="M48,274 C38,278 38,296 48,300 C58,296 58,278 48,274z" fill="${P.hoof}" ${LN(2.4)}/>`,
  [78, 246],
  { z: 1, group: 'tail' },
);
addChar(
  'leg_back',
  'body',
  [58, 254, 34, 52],
  `<line x1="82" y1="262" x2="76" y2="296" ${LN(3)} stroke-width="20"/><line x1="82" y1="262" x2="76" y2="296" stroke="${P.furD}" stroke-width="14" stroke-linecap="round"/><path d="M64,294 C64,288 86,288 86,294 L88,301 C80,305 68,305 62,301Z" fill="${P.hoof}" ${LN(2.6)}/>`,
  [82, 262],
  { z: 2 },
);
addChar(
  'leg_front',
  'body',
  [100, 254, 36, 52],
  `<line x1="114" y1="262" x2="120" y2="296" ${LN(3)} stroke-width="20"/><line x1="114" y1="262" x2="120" y2="296" stroke="${P.furD}" stroke-width="14" stroke-linecap="round"/><path d="M108,294 C108,288 130,288 130,294 L132,301 C124,305 112,305 106,301Z" fill="${P.hoof}" ${LN(2.6)}/>`,
  [114, 262],
  { z: 3 },
);
addChar(
  'quiver',
  'body',
  [36, 118, 56, 92],
  fix(
    `<g transform="rotate(-22 66 190)"><rect x="55" y="156" width="14" height="40" rx="3" fill="${P.woodD}" class="ln" style="stroke-width:2.4"/><rect x="55" y="170" width="14" height="5" fill="${P.gold}" opacity=".9"/><path d="M58,156 v-16 M62,156 v-22 M66,156 v-18" stroke="${P.line}" stroke-width="2" stroke-linecap="round"/><path d="M58,142 l-4,-8 l4,2 l0,6z M62,136 l-4,-8 l4,2z M66,138 l4,-8 l-4,2z" fill="${P.verm}" class="ln" style="stroke-width:1.6"/><path d="M62,136 l4,-8 l-4,2z" fill="${P.amber}" class="ln" style="stroke-width:1.6"/></g>`,
  ),
  [36, 118],
  { z: 4 },
);
addChar(
  'torso',
  'body',
  [56, 176, 86, 100],
  fix(
    `<path d="M72,189 Q98,178 124,189 L135,257 Q98,268 61,257Z" fill="${P.tunic}" class="ln"/><path d="M80,194 Q98,186 116,194 L121,236 Q98,244 76,236Z" fill="${P.tunicL}" opacity=".5"/><path d="M88,187 L98,207 L108,187Z" fill="${P.cream}" class="ln" style="stroke-width:2.4"/><path d="M62,236 L134,236 L135,248 L61,248Z" fill="${P.belt}" class="ln" style="stroke-width:2.6"/><rect x="90" y="233" width="16" height="18" rx="3" fill="${P.gold}" class="ln" style="stroke-width:2.6"/><rect x="94" y="238" width="8" height="8" rx="1.5" fill="none" stroke="${P.line}" stroke-width="2"/><path d="M61,257 L66,271 L75,259 L83,273 L91,260 L99,274 L107,260 L115,273 L123,259 L131,271 L135,257Z" fill="${P.tunicD}" class="ln" style="stroke-width:2.6"/><circle cx="72" cy="196" r="12" fill="${P.tunicD}" class="ln"/><circle cx="125" cy="196" r="12" fill="${P.tunicD}" class="ln"/>`,
  ),
  [56, 176],
  { z: 5 },
);

// ---------------------------------------------------------------- head ----
addChar(
  'horn_far',
  'head',
  [106, 82, 36, 50],
  fix(
    `<path d="M112,124 C112,106 122,92 136,88 C130,98 126,110 128,126Z" fill="${P.hornD}" class="ln" style="stroke-width:2.6"/>`,
  ),
  [120, 126],
  { z: 1, group: 'head' },
);
addChar(
  'ear',
  'head',
  [44, 132, 42, 34],
  fix(
    `<path d="M80,146 C62,138 54,146 52,156 C62,160 72,158 82,156Z" fill="${P.furD}" class="ln"/><path d="M76,149 C66,146 62,150 60,154 C66,155 71,154 77,153Z" fill="${P.muzzle}"/>`,
  ),
  [80, 150],
  { z: 2, group: 'head/ear' },
);
addChar(
  'head',
  'head',
  [70, 120, 86, 70],
  fix(
    `<defs><clipPath id="sk"><ellipse cx="100" cy="150" rx="27" ry="26"/></clipPath></defs><ellipse cx="100" cy="150" rx="27" ry="26" fill="${P.fur}" class="ln"/><g clip-path="url(#sk)"><path d="M70,170 C90,188 120,178 128,158 L128,190 L70,190Z" fill="${P.furD}" opacity=".55"/><path d="M78,134 C84,126 94,124 100,126" stroke="${P.furL}" stroke-width="5" fill="none" stroke-linecap="round" opacity=".8"/></g><ellipse cx="100" cy="150" rx="27" ry="26" fill="none" class="ln"/><path d="M104,147 C108,139 126,138 138,141 C150,144 152,160 148,168 C144,178 128,180 116,177 C106,174 102,160 104,147Z" fill="${P.muzzle}" class="ln"/><path d="M126,142 C136,142 146,148 147,156" stroke="#fff" stroke-opacity=".5" stroke-width="3" fill="none" stroke-linecap="round"/><ellipse cx="141" cy="155" rx="3.6" ry="4.4" fill="${P.line}" transform="rotate(-18 141 155)"/><circle cx="147" cy="173" r="5.2" fill="none" stroke="${P.gold}" stroke-width="3"/><circle cx="147" cy="173" r="5.2" fill="none" stroke="${P.line}" stroke-width=".9"/><ellipse cx="108" cy="163" rx="6.5" ry="4" fill="${P.verm}" opacity=".28"/>`,
  ),
  [98, 184],
  { z: 4, group: 'head' },
);
addChar(
  'cap',
  'head',
  [62, 84, 90, 64],
  fix(
    `<path d="M76,136 C70,112 84,94 106,94 C128,94 142,108 140,130 C124,122 98,122 76,136Z" fill="${P.cap}" class="ln"/><path d="M84,112 C90,102 100,98 110,98" stroke="${P.tunicL}" stroke-width="5" fill="none" stroke-linecap="round" opacity=".85"/><path d="M74,138 C100,122 126,122 143,133" fill="none" class="ln" stroke-width="12"/><path d="M74,138 C100,122 126,122 143,133" fill="none" stroke="${P.tunicD}" stroke-width="6" stroke-linecap="round"/><path d="M104,96 C116,84 128,82 138,88 C130,92 124,96 118,102Z" fill="${P.cap}" class="ln" style="stroke-width:2.6"/>`,
  ),
  [62, 84],
  { z: 6, group: 'head' },
);
addChar(
  'feather',
  'head',
  [24, 64, 78, 52],
  fix(
    `<path d="M92,108 C78,84 52,70 30,74 C48,76 58,88 66,98 C76,108 86,114 92,108Z" fill="${P.verm}" class="ln"/><path d="M88,106 C74,90 58,80 40,76" stroke="#ffd9c8" stroke-width="2" fill="none" stroke-linecap="round" opacity=".9"/><path d="M62,94 l-6,-3 M70,100 l-6,-2" stroke="${P.line}" stroke-width="1.6" stroke-linecap="round"/>`,
  ),
  [92, 106],
  { z: 7, group: 'head/feather' },
);
addChar(
  'horn_near',
  'head',
  [70, 66, 48, 68],
  fix(
    `<path d="M84,128 C74,110 82,84 110,72 C100,88 102,104 112,118 C104,122 94,126 84,128Z" fill="${P.horn}" class="ln"/><path d="M90,112 C88,98 96,86 106,80" stroke="${P.hornD}" stroke-width="4" fill="none" stroke-linecap="round"/>`,
  ),
  [84, 128],
  { z: 8, group: 'head' },
);

// ---------------------------------------------------------------- faces ----
const eyeBox = [96, 122, 40, 40]; // anchor (116,142)
const eyes = {
  open: `<ellipse cx="116" cy="141" rx="7.6" ry="8.6" fill="#fff" class="ln" style="stroke-width:2.6"/><circle cx="118" cy="142" r="4.6" fill="var(--line)"/><circle cx="119.6" cy="140" r="1.7" fill="#fff"/>`,
  focus: `<ellipse cx="116" cy="142" rx="7.6" ry="8.2" fill="#fff" class="ln" style="stroke-width:2.6"/><circle cx="118.4" cy="143" r="4.4" fill="var(--line)"/><circle cx="119.8" cy="141.4" r="1.5" fill="#fff"/><path d="M107,142.5 L125,138 L125,132 L107,132Z" fill="var(--fur)"/><path d="M107,142.5 L125,138" class="ln" style="stroke-width:3"/>`,
  wide: `<ellipse cx="116" cy="140" rx="9.2" ry="10.4" fill="#fff" class="ln" style="stroke-width:2.6"/><circle cx="117" cy="141" r="2.8" fill="var(--line)"/><circle cx="118" cy="140" r="1" fill="#fff"/>`,
  happy: `<path d="M107.5,144 Q116,131 125,144" fill="none" class="ln" style="stroke-width:4"/>`,
  sad: `<ellipse cx="116" cy="142" rx="7.6" ry="8.6" fill="#fff" class="ln" style="stroke-width:2.6"/><circle cx="116.6" cy="145" r="4.8" fill="var(--line)"/><circle cx="118.6" cy="143" r="2" fill="#fff"/><circle cx="114.6" cy="147" r="1.1" fill="#fff"/><path d="M107,139 L125,134 L125,128 L107,128Z" fill="var(--fur)"/><path d="M107,139.5 L125,134" class="ln" style="stroke-width:3"/>`,
  blink: `<path d="M108,143 Q116,148 124,143" fill="none" class="ln" style="stroke-width:3.6"/>`,
  squeeze: `<path d="M108,138 L122,142.5 L108,147" fill="none" class="ln" style="stroke-width:3.6"/>`,
  star: `<path d="M116,131 l3.2,7.4 l8,.8 l-6,5.4 l1.8,7.8 l-7,-4.2 l-7,4.2 l1.8,-7.8 l-6,-5.4 l8,-.8z" fill="var(--gold)" class="ln" style="stroke-width:2.2"/>`,
  dizzy: `<circle cx="116" cy="142" r="9" fill="#fff" class="ln" style="stroke-width:2.4"/><path d="M116,142 m0,0 a2,2 0 0 1 4,0 a4,4 0 0 1 -8,0 a6.5,6.5 0 0 1 13,0" fill="none" stroke="var(--line)" stroke-width="1.8" stroke-linecap="round"/>`,
};
for (const [k, v] of Object.entries(eyes))
  addChar(`face_eye_${k}`, 'head', eyeBox, fix(v), [116, 142], { z: 10, group: 'head', anchor: 'eye', face: 'eye' });
const browBox = [95, 114, 40, 24];
const brows = {
  neutral: 'M106,128 Q115,124 125,128',
  focus: 'M105,124 L127,132',
  happy: 'M105,125 Q115,117 126,123',
  sad: 'M105,132 L126,122',
  wide: 'M106,121 Q116,114 126,119',
  smug: 'M105,129 L126,129 M108,123 Q116,118 124,124',
};
for (const [k, d] of Object.entries(brows))
  addChar(`face_brow_${k}`, 'head', browBox, `<path d="${d}" fill="none" ${LN(4.4)}/>`, [115, 126], {
    z: 11,
    group: 'head',
    anchor: 'brow',
    face: 'brow',
  });
const mouthBox = [103, 150, 56, 40]; // anchor (131,170)
const mouths = {
  flat: `<path d="M121,170 Q132,171.5 143,168" fill="none" class="ln" style="stroke-width:3"/>`,
  press: `<path d="M120,171 Q131,166 144,171" fill="none" class="ln" style="stroke-width:3"/>`,
  smile: `<path d="M120,167 Q131,177 144,165" fill="none" class="ln" style="stroke-width:3.2"/>`,
  smirk: `<path d="M120,171 Q132,173 144,164" fill="none" class="ln" style="stroke-width:3.2"/><path d="M144,164 l3,-3" class="ln" style="stroke-width:2.4"/>`,
  grin: `<path d="M118,165 Q131,166 146,163 Q142,182 128,181 Q118,178 118,165Z" fill="#5b1f22" class="ln" style="stroke-width:2.8"/><path d="M122,177 Q131,171 140,176 Q136,181 128,180Z" fill="#f08a8a"/><path d="M121,166.5 Q131,168 142,165 L142,168.5 Q131,171 121,170Z" fill="#fff"/>`,
  cheer: `<path d="M114,162 Q131,164 150,159 Q148,190 130,189 Q114,186 114,162Z" fill="#5b1f22" class="ln" style="stroke-width:2.8"/><path d="M119,181 Q131,172 144,179 Q139,188 129,187Z" fill="#f08a8a"/><path d="M117,164 Q131,166 147,162 L147,167 Q131,170 117,169Z" fill="#fff"/>`,
  frown: `<path d="M120,176 Q132,166 145,174" fill="none" class="ln" style="stroke-width:3.2"/>`,
  wobble: `<path d="M118,172 q3.6,-5 7.2,0 t7.2,0 t7.2,0 t6,0" fill="none" class="ln" style="stroke-width:3"/>`,
  o: `<ellipse cx="131" cy="171" rx="5.2" ry="6.4" fill="#5b1f22" class="ln" style="stroke-width:2.8"/>`,
  tongue: `<path d="M120,167 Q131,175 144,165" fill="none" class="ln" style="stroke-width:3.2"/><path d="M127,170 Q131,186 137,172Z" fill="#f08a8a" class="ln" style="stroke-width:2.2"/>`,
  gritted: `<path d="M119,166 L144,165 L143,177 L120,178Z" fill="#fff" class="ln" style="stroke-width:2.8"/><path d="M126,166 v11 M132,165.5 v11.5 M138,165 v12 M119.5,171.5 H143.5" stroke="${P.line}" stroke-width="1.6"/>`,
};
for (const [k, v] of Object.entries(mouths))
  addChar(`face_mouth_${k}`, 'head', mouthBox, fix(v), [131, 170], {
    z: 12,
    group: 'head',
    anchor: 'mouth',
    face: 'mouth',
  });
addChar(
  'face_sweat_drop',
  'head',
  [-9, -10, 18, 24],
  `<path d="M0,-8 q-7,10 0,15 q7,-5 0,-15z" fill="#8fd0f0" ${LN(2)}/><path d="M-2,0 q-1,3 1,4" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round"/>`,
  [0, -8],
  { z: 13, group: 'head', anchor: 'sweat', face: 'extra' },
);
addChar('face_blush', 'head', [-10, -7, 20, 14], `<ellipse rx="8" ry="4.6" fill="${P.verm}" opacity=".3"/>`, [0, 0], {
  z: 9,
  group: 'head',
  anchor: 'blush',
  face: 'extra',
});
addChar(
  'face_tear',
  'head',
  [-6, -8, 12, 18],
  `<path d="M0,-6 q-5,7 0,11 q5,-4 0,-11z" fill="#8fd0f0" ${LN(1.6)}/>`,
  [0, -6],
  { z: 13, group: 'head', anchor: 'tear', face: 'extra' },
);
addChar(
  'face_anger_mark',
  'head',
  [-9, -9, 18, 18],
  `<path d="M-7,-3 q4,-1 4,-5 M7,-3 q-4,-1 -4,-5 M-7,3 q4,1 4,5 M7,3 q-4,1 -4,5" fill="none" stroke="${P.verm}" stroke-width="2.4" stroke-linecap="round"/>`,
  [0, 0],
  { z: 13, group: 'head', anchor: 'anger', face: 'extra' },
);
addChar(
  'face_sparkle',
  'head',
  [-9, -9, 18, 18],
  `<path d="M0,-8 Q1,-1 8,0 Q1,1 0,8 Q-1,1 -8,0 Q-1,-1 0,-8Z" fill="${P.amber}" ${LN(1.2)}/>`,
  [0, 0],
  { z: 13, group: 'head', anchor: 'sparkle', face: 'extra' },
);

// ---------------------------------------------------------------- arms ----
const seg = (len) =>
  `<line x1="0" y1="0" x2="${len}" y2="0" ${LN(3)} stroke-width="17"/><line x1="0" y1="0" x2="${len}" y2="0" stroke="${P.fur}" stroke-width="11" stroke-linecap="round"/><line x1="0" y1="3" x2="${len}" y2="3" stroke="${P.furD}" stroke-width="3.6" stroke-linecap="round" opacity=".8"/><line x1="1" y1="-3" x2="${len - 1}" y2="-3" stroke="${P.furL}" stroke-width="2" stroke-linecap="round" opacity=".9"/>`;
const A = { upper: 36, fore: 38 };
for (const side of ['draw', 'bow']) {
  add(
    `arm_${side}_upper`,
    'arms',
    [-9, -9, A.upper + 18, 18],
    seg(A.upper),
    [0, 0],
    toChar(side === 'draw' ? [71, 196] : [125, 196]),
    { z: side === 'draw' ? 1 : 3, bone: 'upper', side, joinFix: 3.2 },
  );
  add(
    `arm_${side}_fore`,
    'arms',
    [-9, -9, A.fore + 18, 18],
    seg(A.fore),
    [0, 0],
    toChar(side === 'draw' ? [71, 196] : [125, 196]),
    { z: side === 'draw' ? 2 : 4, bone: 'fore', side, joinFix: 3.2 },
  );
}
const pawBase = (inner) => `<circle r="9.5" fill="${P.fur}" ${LN(3)}/>${inner}`;
const paws = {
  grip: pawBase(
    `<path d="M-9,-3 q9,5 18,0 M-9,3 q9,5 18,0" stroke="${P.furD}" stroke-width="2.4" fill="none" stroke-linecap="round"/><circle cx="-2" cy="-8" r="3.4" fill="${P.furL}"/>`,
  ),
  hook: pawBase(
    `<circle cx="8" cy="-5" r="3.6" fill="${P.fur}" ${LN(2)}/><circle cx="10" cy="0" r="3.6" fill="${P.fur}" ${LN(2)}/><circle cx="8" cy="5" r="3.6" fill="${P.fur}" ${LN(2)}/><path d="M-6,-6 q4,-3 8,-1" stroke="${P.furL}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  ),
  relaxed: pawBase(
    `<path d="M-6,-6 q5,-3 9,0" stroke="${P.furL}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  ),
  fist: `<circle r="10.5" fill="${P.fur}" ${LN(3)}/><path d="M2,-8 v16 M6,-7 v14" stroke="${P.furD}" stroke-width="2" stroke-linecap="round"/><path d="M-7,-6 q5,-3 9,0" stroke="${P.furL}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  open: `<circle cx="-2" cy="2" r="9" fill="${P.fur}" ${LN(3)}/><circle cx="-8" cy="-7" r="3.8" fill="${P.fur}" ${LN(2)}/><circle cx="-2" cy="-10" r="3.8" fill="${P.fur}" ${LN(2)}/><circle cx="4.5" cy="-8" r="3.8" fill="${P.fur}" ${LN(2)}/><circle cx="9" cy="-2" r="3.8" fill="${P.fur}" ${LN(2)}/><circle cx="-2" cy="2" r="8.6" fill="${P.fur}"/>`,
  flat: `<ellipse rx="11" ry="8" fill="${P.fur}" ${LN(3)}/><path d="M-6,-3 q6,-3 12,0" stroke="${P.furL}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
};
for (const [k, v] of Object.entries(paws))
  add(`paw_${k}`, 'paws', [-14, -14, 28, 28], v, [0, 0], [0, 0], { z: 1, paw: k });

// ---------------------------------------------------------------- bow ----
const limbU = `M0,0 C18,-11 16,-43 -9,-53`;
const limbL = `M0,0 C18,11 16,43 -9,53`;
const limb = (d) =>
  `<path d="${d}" fill="none" stroke="#000" stroke-opacity=".28" stroke-width="11" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${P.woodD}" stroke-width="10" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${P.wood}" stroke-width="6" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#e6b27c" stroke-width="1.8" stroke-linecap="round" opacity=".8" transform="translate(1.5 0)"/>`;
add('bow_limb_upper', 'bow', [-17, -61, 46, 70], limb(limbU), [0, 0], [6, -7], { z: 1, role: 'limbUpper' });
add('bow_limb_lower', 'bow', [-17, -9, 46, 70], limb(limbL), [0, 0], [6, 7], { z: 2, role: 'limbLower' });
add(
  'bow_riser',
  'bow',
  [-9, -14, 20, 28],
  `<rect x="-4" y="-11" width="11" height="22" rx="3" fill="${P.belt}" ${LN(2.4)}/><rect x="-4" y="-6" width="11" height="2.6" fill="${P.gold}"/><rect x="-4" y="3.4" width="11" height="2.6" fill="${P.gold}"/>`,
  [0, 0],
  [0, 0],
  { z: 3, role: 'riser' },
);

// ---------------------------------------------------------------- arrow ----
add(
  'arrow_flight',
  'arrow',
  [-84, -11, 96, 22],
  fix(
    `<line x1="-66" y1="0" x2="-2" y2="0" ${LN(3)} stroke-width="5.6"/><line x1="-66" y1="0" x2="-2" y2="0" stroke="#ecc994" stroke-width="2.6" stroke-linecap="round"/><path d="M4,0 l-12,-5.6 l3.2,5.6 l-3.2,5.6z" fill="#e4eaee" stroke="${P.line}" stroke-width="2.2" stroke-linejoin="round"/><path d="M-66,0 l-6,-8 l15,0 l5,8 l-5,8 l-15,0z" fill="${P.verm}" class="ln" style="stroke-width:2.2"/><path d="M-60,0 l-4,-5 M-60,0 l-4,5" stroke="#ffd9c8" stroke-width="1.4" stroke-linecap="round" opacity=".9"/><path d="M-52,0 l-4,-7 l9,0 l3,7 l-3,7 l-9,0z" fill="${P.amber}" class="ln" style="stroke-width:2"/>`,
  ),
  [0, 0],
  [0, 0],
  { z: 1, role: 'flight' },
);
const vane = (a, c) =>
  `<path transform="rotate(${a}) scale(.62)" d="M0,0 C4,-4 10,-12 5,-16 C0,-18 -4,-12 -3,-6Z" fill="${c}" ${LN(1.8)}/>`;
add(
  'arrow_stuck',
  'arrow',
  [-17, -17, 34, 34],
  `${vane(0, P.verm)}${vane(120, P.amber)}${vane(240, P.verm)}<circle r="2.6" fill="${P.gold}" ${LN(1.4)}/>`,
  [0, 0],
  [0, 0],
  { z: 2, role: 'stuck' },
);
add(
  'arrow_hole',
  'arrow',
  [-8, -8, 16, 16],
  `<ellipse rx="4.6" ry="3.6" fill="#1b0f0a" opacity=".85"/>`,
  [0, 0],
  [0, 0],
  { z: 3, role: 'hole' },
);

// ---------------------------------------------------------------- target ----
const BC = [292, 150];
const ring = (r, f) => `<circle r="${r}" fill="${f}" ${LN(2.4)}/>`;
add(
  'board_face',
  'board',
  [-84, -84, 168, 168],
  `${ring(84, P.ivory)}${ring(57.1, P.blue)}${ring(37, P.verm)}${ring(18.5, P.amber)}<circle r="4.2" fill="${P.gold}" ${LN(1.6)}/><path d="M0,-3 v6 M-3,0 h6" stroke="${P.line}" stroke-width="1.2" stroke-linecap="round"/><circle r="78" fill="none" stroke="${P.navy}" stroke-width="1" opacity=".5"/><path d="M-52,-44 A68,68 0 0 1 -22,-66" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="3.4" stroke-linecap="round"/>`,
  [0, 0],
  BC,
  { z: 2, role: 'face' },
);
add(
  'board_rim',
  'board',
  [-96, -96, 192, 192],
  `<path fill-rule="evenodd" d="M-96,0a96,96 0 1,0 192,0a96,96 0 1,0 -192,0M-84,0a84,84 0 1,0 168,0a84,84 0 1,0 -168,0Z" fill="${P.straw}" ${LN(3)}/><g stroke="${P.strawD}" stroke-width="2.4" stroke-linecap="round">${Array.from(
    { length: 24 },
    (_, i) => {
      const a = (i / 24) * Math.PI * 2;
      return `<path d="M${(Math.cos(a) * 87).toFixed(1)},${(Math.sin(a) * 87).toFixed(1)} L${(Math.cos(a) * 93).toFixed(1)},${(Math.sin(a) * 93).toFixed(1)}"/>`;
    },
  ).join('')}</g>`,
  [0, 0],
  BC,
  { z: 1, role: 'rim' },
);
add(
  'stand',
  'stand',
  [0, 0, 120, 76],
  `<g stroke-linecap="round"><line x1="26" y1="2" x2="6" y2="72" ${LN(3)} stroke-width="12"/><line x1="26" y1="2" x2="6" y2="72" stroke="${P.woodD}" stroke-width="7"/><line x1="94" y1="2" x2="114" y2="72" ${LN(3)} stroke-width="12"/><line x1="94" y1="2" x2="114" y2="72" stroke="${P.woodD}" stroke-width="7"/><line x1="60" y1="0" x2="60" y2="68" ${LN(3)} stroke-width="14"/><line x1="60" y1="0" x2="60" y2="68" stroke="${P.wood}" stroke-width="8"/></g>`,
  [60, 0],
  [292, 232],
  { z: 1 },
);

// ---------------------------------------------------------------- bird ----
const birdCell = (i, flap) => {
  const wing = [
    `M-3,-4 q-3,-9 6,-10 q-1,6 -2,11z`,
    `M-3,-4 q-6,-6 3,-12 q1,6 0,12z`,
    `M-3,-4 q-9,0 -4,-10 q5,4 4,10z`,
    `M-3,-4 q-9,6 -9,-3 q6,-3 9,3z`,
    `M-3,-4 q-3,-12 5,-15 q0,8 -1,15z`,
  ][flap];
  return `<g transform="translate(${i * 40 + 20} 28)"><ellipse cx="0" cy="-3" rx="9" ry="7" fill="#f0b323" ${LN(2.2)}/><path d="M-9,-2 l-8,4 l9,1.5z" fill="#d88f12" ${LN(2)}/><circle cx="7" cy="-9" r="5.5" fill="#f0b323" ${LN(2.2)}/><path d="M11.5,-9.5 l6,2 l-6,2z" fill="#e8591f" ${LN(1.8)}/><circle cx="8.5" cy="-10" r="1.5" fill="#1a110d"/><path d="${wing}" fill="#d88f12" ${LN(2)}/><path d="M-2,4 l0,5 M3,4 l0,5" stroke="#d86a1a" stroke-width="1.8" stroke-linecap="round"/></g>`;
};
add('bird_sheet', 'bird', [0, 0, 200, 40], [0, 1, 2, 3, 4].map((i) => birdCell(i, i)).join(''), [20, 28], [292, 61], {
  z: 1,
});

// ---------------------------------------------------------------- environment (day + night) ----
const ENV = {
  day: {
    sky: ['#cfe4ee', '#eaf3f4'],
    h1: '#b4d3b0',
    h2: '#9cc6a0',
    g1: '#86b886',
    g2: '#6fa575',
    blade: '#5f9a69',
    cloud: '#fff',
    co: 0.75,
  },
  night: {
    sky: ['#16283b', '#1c3348'],
    h1: '#1d3a44',
    h2: '#1b4040',
    g1: '#1f4a43',
    g2: '#1a3e3a',
    blade: '#2c6b57',
    cloud: '#fff',
    co: 0.09,
  },
};
for (const [k, c] of Object.entries(ENV)) {
  const B = [0, 0, 400, 330];
  add(
    `env_sky_${k}`,
    'env',
    B,
    `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.sky[0]}"/><stop offset="1" stop-color="${c.sky[1]}"/></linearGradient></defs><rect width="400" height="330" fill="url(#g)"/>${
      k === 'night'
        ? [
            [40, 30],
            [120, 60],
            [210, 24],
            [300, 48],
            [360, 22],
            [70, 100],
            [250, 90],
            [390, 80],
          ]
            .map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? 0.9 : 1.4}" fill="#fff" opacity=".7"/>`)
            .join('')
        : ''
    }`,
    [0, 0],
    [0, 0],
    { z: 1 },
  );
  add(
    `env_clouds_${k}`,
    'env',
    B,
    `<g fill="${c.cloud}" opacity="${c.co}"><path d="M40,60 c0,-10 14,-14 22,-8 c4,-8 20,-6 22,4 c10,0 14,12 4,16 l-46,0 c-10,-2 -10,-10 -2,-12z"/><path d="M168,34 c0,-7 10,-10 16,-6 c3,-6 14,-4 15,3 c7,0 10,9 3,11 l-33,0 c-7,-1 -7,-7 -1,-8z"/><path d="M330,40 c0,-8 12,-12 19,-7 c4,-7 17,-5 19,4 c8,0 12,10 3,13 l-40,0 c-8,-2 -8,-8 -1,-10z"/></g>`,
    [0, 0],
    [0, 0],
    { z: 2 },
  );
  add(
    `env_hills_far_${k}`,
    'env',
    B,
    `<path d="M0,246 C50,216 100,226 150,238 C210,200 280,214 340,236 C370,226 390,230 400,234 L400,330 L0,330Z" fill="${c.h1}"/>`,
    [0, 0],
    [0, 0],
    { z: 3 },
  );
  add(
    `env_hills_near_${k}`,
    'env',
    B,
    `<path d="M0,266 C70,246 140,252 210,264 C270,246 340,252 400,262 L400,330 L0,330Z" fill="${c.h2}"/>`,
    [0, 0],
    [0, 0],
    { z: 4 },
  );
  add(
    `env_ground_${k}`,
    'env',
    B,
    `<path d="M-5,296 C120,286 260,292 405,292 L405,335 L-5,335Z" fill="${c.g1}"/><path d="M-5,314 C120,306 260,311 405,309 L405,335 L-5,335Z" fill="${c.g2}"/><g fill="${c.blade}"><path d="M20,300 l3,-9 l3,9z M28,302 l2,-7 l3,7z M362,299 l3,-9 l3,9z M370,301 l2,-6 l3,6z M190,305 l2,-7 l3,7z"/></g>`,
    [0, 0],
    [0, 0],
    { z: 5 },
  );
}
add(
  'fx_star_flare',
  'fx',
  [-24, -24, 48, 48],
  `<path d="M0,-22 Q1.8,-1.8 22,0 Q1.8,1.8 0,22 Q-1.8,1.8 -22,0 Q-1.8,-1.8 0,-22Z" fill="${P.gold}" ${LN(1.4)}/><circle r="3.4" fill="#fff"/>`,
  [0, 0],
  [0, 0],
  { z: 1 },
);

// ---------------------------------------------------------------- write ----
for (const [name, f] of files) writeFileSync(join(SRC, `${name}.svg`), f.svg);

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: U });
for (const [name, f] of files) {
  await page.setViewportSize({ width: Math.ceil(f.w), height: Math.ceil(f.h) });
  await page.setContent(`<html><body style="margin:0;background:transparent">${f.svg}</body></html>`);
  await page.screenshot({
    path: join(OUT, `${name}.png`),
    omitBackground: true,
    clip: { x: 0, y: 0, width: f.w, height: f.h },
  });
}
await browser.close();

// z-order: containers are drawn in this order; parts keep the per-container z set above.
const manifest = {
  version: 1,
  note: 'Placeholder set cut from Concept A. Replace the images, then use pivot-tool.html to recalibrate.',
  unit: U,
  stage: { w: 400, h: 330 },
  origin: ORIGIN,
  layers: ['env', 'stand', 'board', 'bird', 'body', 'head', 'arms', 'bow', 'arrow', 'paws', 'fx'],
  markers: {
    neck: toChar([98, 184]),
    shoulderDraw: toChar([71, 196]),
    shoulderBow: toChar([125, 196]),
    tail: toChar([78, 246]),
    ear: toChar([80, 150]),
    feather: toChar([92, 106]),
    eye: toChar([116, 142]),
    brow: toChar([115, 126]),
    mouth: toChar([131, 170]),
    sweat: toChar([92, 114]),
    blush: toChar([108, 163]),
    tear: toChar([116, 152]),
    anger: toChar([124, 118]),
    sparkle: toChar([96, 120]),
  },
  bones: A,
  bow: {
    jointUpper: [6, -7],
    jointLower: [6, 7],
    notchUpper: [-9, -53],
    notchLower: [-9, 53],
    flexDeg: 9,
    nockRest: -6,
    drawPx: 44,
    string: '#f6efe2',
  },
  board: { center: BC, faceRadius: 84, rimRadius: 96 },
  parts: Object.fromEntries(parts.map((p) => [p.name, p])),
};
writeFileSync(join(OUT, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`wrote ${files.size} images and manifest to ${OUT}`);
