/**
 * The bird in the real game.
 *
 * The point of these is not that the bird looks right -- the motion lab at #bird-lab is for that,
 * and a person has to judge it. The point is that turning the bird on changes nothing else: the
 * same round scores the same, the bird stands where it says it stands, it gets out of the way
 * before the arrow arrives, and a player who asked for less motion gets a bird that holds still.
 */

import { expect, type Page, test } from '@playwright/test';
import {
  aimMiddle,
  lockSlider,
  lockTyped,
  nextButton,
  openDaily,
  playRound,
  readoutValue,
  resumeRound,
  shotSettled,
} from './helpers';

const bird = (page: Page) => page.locator('[data-bird="v9"]');
const birdImage = (page: Page) => page.locator('[data-bird="v9"] image');

/** Opens the daily on a question, with whatever bird the query asks for -- by default, the bird. */
async function openWithBird(page: Page, query = ''): Promise<void> {
  await openDaily(page);
  // The question is already open, so coming back resumes it: that waits on the gate, not the intro.
  if (query) {
    await page.goto(`./${query}`);
    await resumeRound(page);
  }
  await expect(page.locator('h2').first()).toBeVisible();
}

/**
 * The board's centre and the top of its painted rim, in stage units, read off the board itself.
 *
 * The rim is world geometry: the board art is a circle filling 98% of its own square, drawn at a
 * known scale about a known centre, so the topmost point of that circle can be computed rather
 * than eyeballed. This is the point the bird's toes are supposed to be on.
 */
/**
 * Readings that survive the scene being rebuilt.
 *
 * Changing the window size tears the scene's <image> elements down and builds them again, so a
 * reading taken in that gap finds nothing at all and throws on a null element -- about one run
 * in fifty, which is what was left of this file's flakiness once the bird itself was stilled.
 * These two return null while the scene is in pieces, and `settled` waits for it to be whole.
 */
async function settled<T>(read: () => Promise<T | null>): Promise<T> {
  let last: T | null = null;
  await expect
    .poll(
      async () => {
        last = await read();
        return last !== null;
      },
      { timeout: 5_000 },
    )
    .toBe(true);
  return last as T;
}

async function boardTop(page: Page): Promise<{ cx: number; rimTop: number } | null> {
  return page.evaluate(() => {
    const board = document.querySelector('[data-layer="board"] image') as SVGImageElement | null;
    if (!board) return null;
    const t = board.parentElement?.getAttribute('transform') ?? '';
    const [cx, cy] = (/translate\(([-\d.]+) ([-\d.]+)\)/.exec(t) ?? []).slice(1).map(Number) as [number, number];
    const k = Number(/scale\(([-\d.]+)\)/.exec(t)?.[1] ?? 1);
    const r = (Number(board.getAttribute('width')) / 2) * k * 0.98;
    return { cx, rimTop: cy - r };
  });
}

/** Any uncaught error fails the test that caused it. */
test.beforeEach(({ page }) => {
  page.on('pageerror', (e) => {
    throw e;
  });
});

test.describe('the bird is simply there', () => {
  test('is drawn with no flag, no switch and nothing asked for', async ({ page }) => {
    await openDaily(page);
    await expect(birdImage(page)).toBeVisible();
    await expect(birdImage(page)).toHaveAttribute('href', /perch|look|blink/);
  });

  test('gives way to the old bird only when the page asks for it by name', async ({ page }) => {
    await openWithBird(page, '?bird=v7');
    await expect(bird(page)).toHaveCount(0);
    // the old bird is a strip of five pictures, and it is still drawn
    await expect(page.locator('[data-layer="bird"] image').first()).toBeVisible();
  });
});

test.describe('it stands on the target', () => {
  test('stands on the top of the rim, at the size the old bird was', async ({ page }) => {
    await openWithBird(page);
    await expect(birdImage(page)).toBeVisible();

    const { cx, rimTop } = await settled(() => boardTop(page));
    const m = await page.evaluate(() => {
      const img = document.querySelector('[data-bird="v9"] image') as SVGImageElement;
      return {
        x: Number(img.getAttribute('x')),
        y: Number(img.getAttribute('y')),
        w: Number(img.getAttribute('width')),
        h: Number(img.getAttribute('height')),
      };
    });

    // its feet are on the rim: not floating above it, not sunk into it
    expect(m.y + m.h).toBeGreaterThan(rimTop - 2);
    expect(m.y + m.h).toBeLessThan(rimTop + 4);
    // and it is over the middle of the board, at about the size the old bird was
    expect(m.x + m.w / 2).toBeGreaterThan(cx - 6);
    expect(m.x + m.w / 2).toBeLessThan(cx + 6);
    expect(m.w).toBeGreaterThan(24);
    expect(m.w).toBeLessThan(56);
  });

  test('is not hidden by the floating HUD on a narrow desktop window', async ({ page }) => {
    // The header floats over the scene here, and the signs used to run in one row across the top
    // of the target, which put the streak sign in front of whatever was standing on it.
    await page.setViewportSize({ width: 1024, height: 700 });
    await openWithBird(page);
    await expect(birdImage(page)).toBeVisible();

    const clash = await page.evaluate(() => {
      const bird = document.querySelector('[data-bird="v9"] image')?.getBoundingClientRect();
      if (!bird) return ['no bird'];
      const over = (el: Element) => {
        const r = el.getBoundingClientRect();
        return !(bird.right < r.left || bird.left > r.right || bird.bottom < r.top || bird.top > r.bottom);
      };
      return [...document.querySelectorAll('.brand, .sign, .laurel-timer, .top button')]
        .filter(over)
        .map((e) => e.className.toString());
    });

    expect(clash).toEqual([]);
  });

  test('stays on the target when the window changes size', async ({ page }) => {
    /*
     * Still the bird before measuring it.
     *
     * This asks a question about layout -- does the bird follow the target or the window -- but
     * it was answering it with a live bird. Between the two readings the bird looks about, and
     * each pose is its own sprite with its own width: measured over nine seconds with no resize
     * at all, the width wandered by 6.09 where this test allows less than 1, and the pose changed
     * three times. It passed whenever both readings happened to land on the same sprite at the
     * same point in its breathing, which is most of the time, and failed otherwise.
     *
     * Reduced motion is the app's own way of holding the bird still -- it stops animating after a
     * frame or two -- and the layout it is perched by is the same either way. Under it the two
     * readings agree exactly.
     */
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openWithBird(page);
    await expect(birdImage(page)).toBeVisible();
    const read = () =>
      page.evaluate(() => {
        const img = document.querySelector('[data-bird="v9"] image') as SVGImageElement | null;
        const board = document.querySelector('[data-layer="board"] image') as SVGImageElement | null;
        if (!img || !board) return null;
        const t = board.parentElement?.getAttribute('transform') ?? '';
        return {
          offset:
            Number(img.getAttribute('x')) +
            Number(img.getAttribute('width')) / 2 -
            Number(/translate\(([-\d.]+)/.exec(t)?.[1]),
          w: Number(img.getAttribute('width')),
        };
      });

    const before = await settled(read);
    const topBefore = await settled(() => boardTop(page));
    await page.setViewportSize({ width: 1280, height: 900 });
    await expect(birdImage(page)).toBeVisible();
    const after = await settled(read);
    const topAfter = await settled(() => boardTop(page));
    expect(Math.abs(topAfter.rimTop - topBefore.rimTop)).toBeLessThan(0.01);

    // it tracks the target rather than the viewport, and never rescales
    expect(Math.abs(after.offset - before.offset)).toBeLessThan(6);
    expect(Math.abs(after.w - before.w)).toBeLessThan(1);
  });
});

test.describe('it gets out of the way', () => {
  test('has left the target before the arrow reaches it', async ({ page }) => {
    await openWithBird(page);
    await expect(birdImage(page)).toBeVisible();

    const perched = await page.evaluate(() =>
      Number((document.querySelector('[data-bird="v9"] image') as SVGImageElement).getAttribute('x')),
    );

    // Watch the whole flight rather than only its end: by the time the shot has settled the
    // scene has moved on, so the question is whether the bird was ever clear while the arrow
    // was in the air.
    await page.evaluate((x0) => {
      const w = window as unknown as { __bird: { left: boolean } };
      w.__bird = { left: false };
      const tick = () => {
        const g = document.querySelector('[data-bird="v9"]');
        const img = g?.querySelector('image');
        const hidden = !g || !img || g.getAttribute('display') === 'none';
        const faded = !hidden && Number(g.getAttribute('opacity') ?? '1') < 0.5;
        const far = !hidden && Math.abs(Number(img?.getAttribute('x')) - x0) > 30;
        if (hidden || faded || far) w.__bird.left = true;
        requestAnimationFrame(tick);
      };
      tick();
    }, perched);

    await lockSlider(page);
    await shotSettled(page);

    const left = await page.evaluate(() => (window as unknown as { __bird: { left: boolean } }).__bird.left);
    expect(left).toBe(true);
  });
});

test.describe('it does not get in the way of the game', () => {
  test('a full round scores exactly as it does with the old bird', async ({ page }) => {
    await openWithBird(page, '?bird=v7');
    const plain = await playRound(page);

    await page.context().clearCookies();
    await page.evaluate(() => localStorage.clear());
    await openWithBird(page);
    const withBird = await playRound(page);

    expect(withBird).toBe(plain);
  });

  test('the question, the timer and the controls still work', async ({ page }) => {
    await openWithBird(page);
    await expect(page.locator('.clock, .laurel-timer')).toBeVisible();
    // The middle of whichever ruler the day deals, typed: a fixed number would be out of range on some questions.
    await aimMiddle(page);
    await lockTyped(page, String(await readoutValue(page)));
    await expect(page.locator('.verdict')).toBeVisible();
    await nextButton(page).click();
    await expect(page.locator('h2').first()).toBeVisible();
  });

  test('a missing sprite leaves the game perfectly playable', async ({ page }) => {
    await page.route(/bird9|perch_|look_|takeoff_|flight_|landing_/, (route) => route.abort());
    await openWithBird(page);
    // no bird drawn, but the round plays and scores
    await expect(page.locator('h2').first()).toBeVisible();
    const total = await playRound(page);
    expect(Number.isFinite(total)).toBe(true);
  });
});

test.describe('less motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('holds a single frame instead of fidgeting', async ({ page }) => {
    await openWithBird(page);
    await expect(birdImage(page)).toBeVisible();
    const href = () => page.getAttribute('[data-bird="v9"] image', 'href');
    const first = await href();
    await page.waitForTimeout(1500);
    expect(await href()).toBe(first);
    await page.waitForTimeout(1500);
    expect(await href()).toBe(first);
  });
});
