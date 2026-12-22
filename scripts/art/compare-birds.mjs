/**
 * Side-by-side recordings of the old bird and the new one, in the real game.
 *
 * Both birds are driven through the same moments at the same size: perched and idling, then the
 * departure as the arrow is loosed. Each capture is a burst of clipped screenshots of the target,
 * so the two strips line up frame for frame and can be laid next to each other.
 *
 * Needs the production build on a server:
 *
 *   npx vite build && npx vite preview --port 4173
 *   node scripts/art/compare-birds.mjs
 *
 * Writes PNG bursts to docs/bird-v9-compare/frames/, which `compose-birds.py` turns into the
 * stills and the animation. The two steps are separate so the slow one can be done once.
 */

import { mkdir, rm, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const BASE = process.env.BASE ?? 'http://localhost:4173';
const OUT = new URL('../../docs/bird-v9-compare/frames/', import.meta.url).pathname;

/** The two birds, as the page asks for them. */
const BIRDS = [
  { id: 'v7', query: '?bird=v7', label: 'V7 (shipped)' },
  { id: 'v9', query: '', label: 'V9 (new)' },
];

const SIZES = [
  { id: 'desktop', width: 1440, height: 900 },
  // the narrow end of the immersive layout, where the floating HUD sits over the target's top
  { id: 'narrow', width: 1024, height: 700 },
  { id: 'mobile', width: 375, height: 812 },
];

/**
 * The page's clock is frozen and stepped by hand, one beat at a time, so a screenshot can take as
 * long as it likes without the animation running on underneath it. A beat is the bird's own frame
 * time, so every frame of the sequences is seen exactly once and the two birds are stepped through
 * the same moments.
 */
const BEAT = 84;
/** Perched: long enough for a blink and a look round. */
const IDLE = { frames: 30, beats: 2 };
/** From the moment the guess is locked: Bully draws, looses, and the bird clears off. */
const AWAY = { frames: 44, beats: 1 };

/** The puzzle is pinned to one day so both birds are shot against the same question. */
const DAY = new Date(2026, 11, 20, 12);

/**
 * Two framings, in page pixels.
 *
 * `perch` is the painted target with a little room above it: close enough to see where the toes
 * are. `away` is wide, because the bird leaves to the right and clean off the stage, and a crop
 * that shows the contact point well enough loses the departure after two frames.
 */
async function clips(page) {
  return page.evaluate(() => {
    const board = document.querySelector('[data-layer="board"] image');
    if (!board) return null;
    const r = board.getBoundingClientRect();
    // the art is a circle filling 98% of a square canvas, so the painted board is inset a little
    const inset = r.width * 0.01;
    const w = r.width - 2 * inset;
    const box = (x, y, width, height) => ({
      x: Math.round(Math.max(0, x)),
      y: Math.round(Math.max(0, y)),
      width: Math.round(Math.min(innerWidth - Math.max(0, x), width)),
      height: Math.round(Math.min(innerHeight - Math.max(0, y), height)),
    });
    return {
      perch: box(r.left + inset - w * 0.1, r.top + inset - w * 0.3, w * 1.2, w * 1.4),
      away: box(r.left + inset - w * 0.5, 0, innerWidth, r.top + inset + w * 0.75),
    };
  });
}

/** Steps the page's clock and shoots each step, writing `<name>-00.png`. Returns the step in ms. */
async function burst(page, clip, dir, name, { frames, beats }) {
  for (let i = 0; i < frames; i++) {
    if (i) await page.clock.runFor(BEAT * beats);
    await page.screenshot({ path: `${dir}/${name}-${String(i).padStart(2, '0')}.png`, clip });
  }
  return BEAT * beats;
}

async function capture(browser, bird, size) {
  const page = await browser.newPage({ viewport: { width: size.width, height: size.height } });
  const dir = `${OUT}${size.id}/${bird.id}`;
  await mkdir(dir, { recursive: true });

  // the same puzzle every time, no dependence on the font server, and a clock that only moves
  // when this script moves it
  await page.clock.install({ time: DAY });
  await page.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, (route) => route.abort());
  await page.goto(`${BASE}/${bird.query}`);
  await page.locator('h2').first().waitFor();
  // decoding runs on real time, not the page's clock, so give the art a moment of each
  await page.waitForTimeout(1200);
  await page.clock.runFor(1200);
  await page.waitForTimeout(600);
  await page.clock.runFor(600);

  const clip = await clips(page);
  if (!clip) throw new Error('no board on the page');

  const idleMs = await burst(page, clip.perch, dir, 'idle', IDLE);

  // loose the arrow, and watch the bird get out of its way
  await page.getByRole('button', { name: /Lock in guess/ }).click();
  const awayMs = await burst(page, clip.away, dir, 'away', AWAY);

  await page.close();
  return { bird: bird.id, size: size.id, clip, idleMs, awayMs };
}

const browser = await chromium.launch();
await rm(OUT, { recursive: true, force: true });
const runs = [];
for (const size of SIZES) {
  for (const bird of BIRDS) {
    const r = await capture(browser, bird, size);
    runs.push(r);
    console.log(`${r.size}/${r.bird}: ${IDLE.frames} idle and ${AWAY.frames} away, ${r.idleMs}/${r.awayMs} ms a frame`);
  }
}
await browser.close();
await writeFile(
  `${OUT}runs.json`,
  `${JSON.stringify({ beat: BEAT, birds: BIRDS, sizes: SIZES, idle: IDLE, away: AWAY, runs }, null, 2)}\n`,
);
console.log(`frames in ${OUT}`);
