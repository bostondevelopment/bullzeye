import type { Result } from '../types';
import { rngFor } from '../game/rng';

// Target geometry in a 200x200 viewBox. Error of RANGE decades hits the outer ring; farther misses stick in the bale.
const C = 100, R = 80, RANGE = 0.8, MAX = 1.17;
const RINGS: [number, string][] = [[1, 'var(--surface)'], [0.75, 'var(--rule)'], [0.5, 'var(--surface)'], [0.3, 'var(--rule)'], [0.14, 'var(--ink)']];

const radiusFor = (e: number) => R * Math.min(MAX, e / RANGE);

/** Where a guess lands. Too high lands above the bullseye, too low below; the sideways drift is seeded so it is stable. */
export function hitFor(r: Result): { x: number; y: number } {
  const rad = radiusFor(r.e);
  const jitter = (rngFor('aim|' + r.q.id + '|' + r.guess)() - 0.5) * 1.8;
  const up = r.guess >= r.q.truth ? 1 : -1;
  return { x: C + rad * Math.sin(jitter), y: C - up * rad * Math.cos(jitter) };
}

function boardSVG(): string {
  const rings = RINGS.map(([f, fill]) => `<circle cx="${C}" cy="${C}" r="${R * f}" fill="${fill}" stroke="var(--ink)" stroke-width="1.5"/>`).join('');
  const cross = `<path d="M${C - 5},${C} h10 M${C},${C - 5} v10" stroke="var(--paper)" stroke-width="1.5"/>`;
  return `<circle cx="${C}" cy="${C}" r="94" fill="color-mix(in srgb, var(--rule) 55%, var(--surface))" stroke="var(--rule)"/>${rings}${cross}`;
}

function arrowAt(p: { x: number; y: number }): string {
  // Tail leans back toward the board centre, rotated, so it reads as an arrow angled into the target.
  let dx = C - p.x, dy = C - p.y;
  const len = Math.hypot(dx, dy);
  if (len < 4) { dx = -1; dy = -0.7; } else { dx /= len; dy /= len; }
  const a = 0.55, ca = Math.cos(a), sa = Math.sin(a);
  const ux = dx * ca - dy * sa, uy = dx * sa + dy * ca;
  const L = 34, tx = ux * L, ty = uy * L;
  const px = -uy, py = ux; // perpendicular for fletching
  const vane = (t: number) => {
    const bx = ux * L * t, by = uy * L * t;
    return `M${bx},${by} l${ux * 7 + px * 5},${uy * 7 + py * 5} M${bx},${by} l${ux * 7 - px * 5},${uy * 7 - py * 5}`;
  };
  return `<g transform="translate(${p.x.toFixed(1)},${p.y.toFixed(1)})"><g class="stuck">` +
    `<line x1="0" y1="0" x2="${tx.toFixed(1)}" y2="${ty.toFixed(1)}" stroke="var(--you)" stroke-width="2.6" stroke-linecap="round"/>` +
    `<path d="${vane(0.88)} ${vane(0.7)}" stroke="var(--you)" stroke-width="2" stroke-linecap="round" fill="none"/>` +
    `<circle r="4" fill="var(--you)" stroke="var(--surface)" stroke-width="1.5"/></g></g>`;
}

/** Crowd median drawn as a dashed teal ring: an arrow inside it beat the crowd. */
function crowdRing(r: Result): string {
  const cr = radiusFor(r.ce);
  if (cr < 2) return `<circle cx="${C}" cy="${C}" r="4" fill="none" stroke="var(--crowd)" stroke-width="2.5" class="cring"/>`;
  return `<circle cx="${C}" cy="${C}" r="${cr.toFixed(1)}" fill="none" stroke="var(--crowd)" stroke-width="2.5" stroke-dasharray="5 4" class="cring"/>`;
}

/** Bow drawn back, released, arrow flies to the target edge. Skipped motion shows the bow at rest. */
function bowScene(animate: boolean): string {
  const rest = 'M46,8 L46,55 L46,102', drawn = 'M46,8 L22,55 L46,102';
  const string = animate
    ? `<path class="bstring" fill="none" stroke="var(--ink)" stroke-width="1.6" d="${rest}"><animate attributeName="d" dur="2.1s" fill="freeze" keyTimes="0;0.45;0.46;0.52;1" values="${rest};${drawn};${drawn};${rest};${rest}"/></path>`
    : `<path fill="none" stroke="var(--ink)" stroke-width="1.6" d="${rest}"/>`;
  const arrow = animate
    ? `<g class="flyer"><line x1="22" y1="55" x2="112" y2="55" stroke="var(--you)" stroke-width="3" stroke-linecap="round"/><path d="M104,55 l8,0 l-8,-5 M104,55 l8,0 l-8,5" fill="var(--you)" stroke="var(--you)" stroke-width="1.5"/><path d="M22,55 l-8,-5 M22,55 l-8,5 M30,55 l-8,-5 M30,55 l-8,5" stroke="var(--you)" stroke-width="2" stroke-linecap="round"/></g>`
    : '';
  return `<svg class="bowscene" viewBox="0 0 360 110" aria-hidden="true" focusable="false">` +
    `<path d="M46,8 Q86,55 46,102" fill="none" stroke="var(--ink)" stroke-width="5" stroke-linecap="round"/>${string}${arrow}` +
    `<rect x="52" y="48" width="9" height="14" rx="2" fill="var(--ink)"/>` +
    `<ellipse cx="338" cy="55" rx="6" ry="46" fill="var(--ink)"/><ellipse cx="338" cy="55" rx="2" ry="15" fill="var(--you)"/></svg>`;
}

const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Reveal: the shot, then the landing. */
export function revealTargetHTML(r: Result): string {
  const near = r.acc >= 80 ? 'Close to the bullseye.' : r.acc >= 50 ? 'On the board, off the centre.' : r.acc >= 20 ? 'Outer rings.' : 'Missed the board.';
  const beat = r.bonus > 0;
  return `<figure class="range" aria-label="Archery view of your guess. The bullseye is the true answer. ${near}">` +
    bowScene(!reduced()) +
    `<svg class="board" viewBox="0 0 200 200" focusable="false" role="img" aria-label="${near}">${boardSVG()}${crowdRing(r)}${arrowAt(hitFor(r))}</svg>` +
    `<figcaption class="legend"><span class="lg you">Your arrow</span><span class="lg crowd">Crowd median${beat ? ': you landed inside it' : ''}</span></figcaption></figure>`;
}

/** Done: all five arrows on one board, numbered in question order. */
export function doneTargetHTML(rs: Result[]): string {
  const dots = rs.map((r, i) => {
    const p = hitFor(r);
    return `<g><circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="8" fill="var(--you)" stroke="var(--surface)" stroke-width="1.5"/>` +
      `<text x="${p.x.toFixed(1)}" y="${(p.y + 3.6).toFixed(1)}" text-anchor="middle" font-family="var(--font-mono)" font-size="10" font-weight="700" fill="var(--on-you)">${i + 1}</text></g>`;
  }).join('');
  return `<figure class="range done"><svg class="board" viewBox="0 0 200 200" focusable="false" role="img" aria-label="All five arrows on the target">${boardSVG()}${dots}</svg>` +
    `<figcaption class="legend"><span class="lg you">Arrows 1 to 5, in the order you shot them</span></figcaption></figure>`;
}
