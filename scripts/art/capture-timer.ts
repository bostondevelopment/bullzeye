/**
 * Photographs the countdown in the real game.
 *
 * Every shot is of the game itself, on the pinned clock the browser tests use, so the plaque reads
 * what it says it reads: the clock is stopped once the puzzle is up, then crept forward onto each
 * mark the same way `tests/e2e/timer.spec.ts` does. Run it against a built site:
 *
 *   npx vite build && npx vite preview --port 4199 --strictPort &
 *   npx tsx scripts/art/capture-timer.ts
 */

import { mkdir } from 'node:fs/promises';
import { type Browser, chromium, devices, type Page } from 'playwright';

const BASE = process.env.BASE ?? 'http://127.0.0.1:4199/';
const OUT = process.env.OUT ?? 'docs/bullzeye_laurel_timer/implemented';
/** The same noon as the tests, so the puzzle, its number and its questions are the ones they pin. */
const TODAY = new Date(2026, 11, 20, 12);
const FONTS = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;

const DESKTOP = { viewport: { width: 1280, height: 800 } };
const MOBILE = { ...devices['Pixel 5'], viewport: { width: 360, height: 740 } };

/** Whole seconds showing on the plaque, or -1 while there is no plaque to read. */
async function secondsShown(page: Page): Promise<number> {
  const text = await page
    .locator('.lt-clock span')
    .textContent()
    .catch(() => null);
  if (!text) return -1;
  const [minutes, seconds] = text.split(':');
  return Number(minutes) * 60 + Number(seconds);
}

/** Opens the daily puzzle and stops the clock on it, wound up to the full time. */
async function openTimed(page: Page): Promise<void> {
  await page.clock.install({ time: TODAY });
  await page.route(FONTS, (route) => route.abort());
  await page.goto(BASE);
  await page.locator('h2').first().waitFor();
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 500));
  /**
   * The painted scene arrives in a chunk of its own and draws on a frame, and a stopped clock hands
   * out neither, so it has to be wound on by hand or every photograph is of an empty range. A few
   * hundredths of a second is enough, and leaves the plaque still reading the full time.
   */
  for (let i = 0; i < 100; i++) {
    if ((await page.locator('.shot').getAttribute('data-art')) === 'ready') break;
    await page.clock.runFor(20);
  }
  for (let i = 0; i < 10; i++) await page.clock.runFor(16);
  for (let i = 0; i < 100 && (await secondsShown(page)) !== 30; i++) await page.clock.runFor(20);
}

/** Creeps the clock onto a mark, as the tests do, so the reading is exact rather than near. */
async function tickTo(page: Page, target: number): Promise<void> {
  const now = await secondsShown(page);
  if (now - target > 1) await page.clock.runFor((now - target - 1) * 1000);
  for (let i = 0; i < 40 && (await secondsShown(page)) > target; i++) await page.clock.runFor(50);
  await page.clock.runFor(100);
}

async function shoot(page: Page, name: string): Promise<void> {
  // The shells cross-fade on a CSS transition, which runs on the real clock rather than the stopped
  // one, so give it longer than its own half second to finish before the shutter.
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  console.log(`  ${name}.png`);
}

type Shape = { readonly label: string; readonly options: Record<string, unknown> };

/** The countdown at each of its marks, plus the results screen it is absent from. */
async function round(browser: Browser, shape: Shape, suffix = ''): Promise<void> {
  console.log(`${shape.label}${suffix}:`);
  for (const seconds of [30, 10, 5, 0]) {
    const context = await browser.newContext({ ...shape.options });
    const page = await context.newPage();
    await openTimed(page);
    if (seconds !== 30) await tickTo(page, seconds);
    // At zero the arrow is already away: wind the shot on so the photograph shows where it lands.
    if (seconds === 0) for (let i = 0; i < 150; i++) await page.clock.runFor(16);
    await shoot(page, `${shape.label}${suffix}-${String(seconds).padStart(2, '0')}s`);
    await context.close();
  }

  const context = await browser.newContext({ ...shape.options });
  const page = await context.newPage();
  await openTimed(page);
  for (let i = 0; i < 5; i++) {
    await page.getByRole('button', { name: /Lock in guess/ }).click();
    for (let i = 0; i < 150 && !(await page.locator('.verdict').count()); i++) await page.clock.runFor(16);
    await page.locator('.verdict').waitFor();
    await page.getByRole('button', { name: /Next question|See results/ }).click();
    for (let n = 0; n < 200 && (await secondsShown(page)) !== 30; n++) await page.clock.runFor(20);
  }
  await page.locator('.big strong').waitFor();
  await shoot(page, `${shape.label}${suffix}-results`);
  await context.close();
}

async function main(): Promise<void> {
  await mkdir(OUT, { recursive: true });
  const browser = await chromium.launch();

  await round(browser, { label: 'desktop', options: DESKTOP });
  await round(browser, { label: 'mobile', options: MOBILE });
  await round(browser, { label: 'desktop', options: { ...DESKTOP, colorScheme: 'dark' } }, '-night');
  await round(browser, { label: 'mobile', options: { ...MOBILE, colorScheme: 'dark' } }, '-night');

  // Reduced motion: the same marks, with every animation the emblem has turned off.
  console.log('reduced motion:');
  for (const seconds of [5, 0]) {
    const context = await browser.newContext({ ...DESKTOP, reducedMotion: 'reduce' });
    const page = await context.newPage();
    await openTimed(page);
    await tickTo(page, seconds);
    await shoot(page, `desktop-reduced-motion-${String(seconds).padStart(2, '0')}s`);
    await context.close();
  }

  // The QA page, which shows every state at once at several sizes.
  console.log('QA page:');
  for (const shape of [
    { label: 'desktop', options: DESKTOP },
    { label: 'mobile', options: MOBILE },
  ]) {
    const context = await browser.newContext({ ...shape.options });
    const page = await context.newPage();
    await page.route(FONTS, (route) => route.abort());
    await page.goto(`${BASE}#timer-qa`);
    await page.locator('.laurel-timer').first().waitFor();
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${OUT}/${shape.label}-qa-page.png`, fullPage: true });
    console.log(`  ${shape.label}-qa-page.png`);
    await context.close();
  }

  await browser.close();
}

await main();
