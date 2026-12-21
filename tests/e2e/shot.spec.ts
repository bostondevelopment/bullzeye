import { expect, type Page, test } from '@playwright/test';
import answers from '../../data/answers.json' with { type: 'json' };
import { lockSlider, lockTyped, nextButton, openDaily, playRound, shotSettled, unitToggle } from './helpers';

/** The first question on the pinned day, in US units, on a 10 to 10,000 ruler. */
const TRUTH = answers.answers.find((a) => a.id === 'titanic')?.truths.us?.value ?? Number.NaN;
/** The guess that scores about this accuracy (it halves every 0.2 decades). */
const guessFor = (accuracy: number, high = true) =>
  String(Number((TRUTH * 10 ** ((high ? 1 : -1) * 0.2 * Math.log2(100 / accuracy))).toPrecision(6)));

const shot = (page: Page) => page.locator('.shot');
const picture = (page: Page) => page.locator('.stage svg[role="img"]');

/** Any uncaught error fails the test that caused it. */
test.beforeEach(({ page }) => {
  page.on('pageerror', (e) => {
    throw e;
  });
});

test.describe('reactions', () => {
  const cases = [
    { name: 'perfect', guess: String(TRUTH), ring: 'gold', reaction: 'bull', says: 'Bullseye!', heard: 'exact centre' },
    {
      name: 'gold',
      guess: guessFor(94),
      ring: 'gold',
      reaction: 'inner',
      says: 'So close!',
      heard: 'gold ring, above',
    },
    {
      name: 'red',
      guess: guessFor(85, false),
      ring: 'red',
      reaction: 'strong',
      says: 'Nice shot',
      heard: 'red ring, below',
    },
    {
      name: 'light blue',
      guess: guessFor(65),
      ring: 'blue',
      reaction: 'outer',
      says: 'On the board',
      heard: 'light blue ring',
    },
    { name: 'navy', guess: guessFor(35), ring: 'navy', reaction: 'edge', says: 'A bit wide', heard: 'navy ring' },
    { name: 'white', guess: guessFor(15), ring: 'white', reaction: 'edge', says: 'Barely!', heard: 'white ring' },
    { name: 'high miss', guess: '10000', ring: 'off', reaction: 'miss', says: 'Whoops…', heard: 'flying over' },
    { name: 'low miss', guess: '10', ring: 'off', reaction: 'miss', says: 'Whoops…', heard: 'dropping below' },
  ];
  for (const c of cases) {
    test(`${c.name}: ring, reaction, caption and description agree`, async ({ page }) => {
      await openDaily(page);
      await lockTyped(page, c.guess);
      await expect(shot(page)).toHaveAttribute('data-ring', c.ring);
      await expect(shot(page)).toHaveAttribute('data-reaction', c.reaction);
      await shotSettled(page);
      await expect(shot(page)).toHaveAttribute('data-shot', 'done');
      await expect(page.locator('.callout.on')).toHaveText(c.says);
      await expect(picture(page)).toHaveAttribute('aria-label', new RegExp(c.heard));
    });
  }

  test('a score that rounds up across a ring says so', async ({ page }) => {
    await openDaily(page);
    await lockTyped(page, guessFor(79.7));
    await expect(shot(page)).toHaveAttribute('data-ring', 'blue');
    await expect(page.locator('.scoreline')).toContainText('Accuracy 80');
    await expect(page.locator('.note')).toContainText('79.');
  });
});

test.describe('pace', () => {
  test('the numbers wait for the arrow, then the total counts them', async ({ page }) => {
    await openDaily(page);
    await lockTyped(page, String(TRUTH));
    await expect(page.locator('.answer.pending')).toHaveCount(1);
    await expect(page.locator('.status .tot')).toHaveText('Score 0');
    await shotSettled(page);
    await expect(page.locator('.answer.pending')).toHaveCount(0);
    await expect(page.locator('.status .tot')).not.toHaveText('Score 0');
  });

  test('Skip shows the result at once', async ({ page }) => {
    await openDaily(page);
    await lockSlider(page);
    await page.getByRole('button', { name: 'Skip' }).click();
    await expect(shot(page)).toHaveAttribute('data-shot', 'done', { timeout: 300 });
    await expect(page.locator('.answer.pending')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Skip' })).toHaveCount(0);
  });

  test('tapping the picture skips too', async ({ page }) => {
    await openDaily(page);
    await lockSlider(page);
    await page.locator('.scene').click({ position: { x: 60, y: 120 } });
    await expect(shot(page)).toHaveAttribute('data-shot', 'done', { timeout: 300 });
  });

  test('skipping while the art is still loading shows the numbers now and a settled picture later', async ({
    page,
  }) => {
    let release = () => {};
    const gate = new Promise<void>((r) => {
      release = r;
    });
    await page.route('**/head-*.webp', async (route) => {
      await gate;
      await route.continue();
    });
    await openDaily(page);
    await lockSlider(page);
    await page.getByRole('button', { name: 'Skip' }).click();
    await expect(page.locator('.answer.pending')).toHaveCount(0, { timeout: 300 });
    release();
    await shotSettled(page);
  });

  test('Next is on screen and works while the arrow is still flying', async ({ page }) => {
    await openDaily(page);
    for (let i = 0; i < 5; i++) {
      await lockSlider(page);
      await expect(nextButton(page)).toBeInViewport({ ratio: 1 });
      await nextButton(page).click();
    }
    await expect(page.locator('.big strong')).not.toBeEmpty();
    await page.waitForTimeout(1500); // anything left running would throw or redraw here
    await expect(page.locator('.scene')).toHaveCount(0);
  });

  test('switching game mode in the middle of a shot is clean', async ({ page }) => {
    await openDaily(page);
    await lockSlider(page);
    await page.getByRole('button', { name: 'Practice' }).click();
    await expect(page.locator('.eyebrow').first()).toHaveText('Question 1 of 5');
    await page.waitForTimeout(1500);
    await expect(page.locator('.scene')).toHaveCount(0);
  });

  test('reduced motion goes straight to the result', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openDaily(page);
    await page.waitForLoadState('networkidle');
    await lockSlider(page);
    await expect(shot(page)).toHaveAttribute('data-shot', 'done', { timeout: 300 });
    await expect(page.getByRole('button', { name: 'Skip' })).toHaveCount(0);
    await expect(page.locator('.answer.pending')).toHaveCount(0);
  });
});

test.describe('artwork', () => {
  const scenery = (page: Page) => {
    const seen: string[] = [];
    page.on('request', (r) => {
      const m = r.url().match(/env_scene_(day|night)/);
      if (m?.[1]) seen.push(m[1]);
    });
    return seen;
  };

  test('is fetched while the player answers, for the current theme only', async ({ page }) => {
    const seen = scenery(page);
    await openDaily(page);
    await expect.poll(() => seen).toEqual(['day']);
    await lockSlider(page);
    await expect(shot(page)).toHaveAttribute('data-shot', /playing|done/);
    expect(new Set(seen)).toEqual(new Set(['day']));
  });

  test('follows the theme, in the middle of a shot and after it', async ({ page }) => {
    await openDaily(page);
    await lockSlider(page);
    const visible = (theme: string) =>
      page.locator(`.scene g:not([display="none"]) > image[href*="env_scene_${theme}"]`);
    await expect(visible('day')).toHaveCount(1);
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(visible('night')).toHaveCount(1);
    await expect(visible('day')).toHaveCount(0);
    await shotSettled(page);
    await page.emulateMedia({ colorScheme: 'light' });
    await expect(visible('day')).toHaveCount(1);
    await expect(shot(page)).toHaveAttribute('data-shot', 'done');
  });

  for (const [what, pattern] of [
    ['one image', '**/head-*.webp'],
    ['all images', '**/*.webp'],
    ['the animation code', '**/scene-*.js'],
  ] as const) {
    test(`if ${what} cannot load, the plain target shows the same shot`, async ({ page }) => {
      await page.route(pattern, (route) => route.abort());
      await openDaily(page);
      await lockTyped(page, guessFor(65));
      await expect(shot(page)).toHaveAttribute('data-shot', 'plain');
      await expect(picture(page)).toHaveAttribute('aria-label', /light blue ring, above/);
      await expect(page.locator('.callout.on')).toHaveText('On the board');
      await expect(page.locator('.answer.pending')).toHaveCount(0);
      await nextButton(page).click();
      await expect(page.locator('.eyebrow').first()).toHaveText('Question 2 of 5');
    });
  }

  test('if it is slow, the reveal does not wait for it', async ({ page }) => {
    await page.route('**/*.webp', async (route) => {
      await new Promise((r) => setTimeout(r, 6000));
      await route.continue().catch(() => undefined);
    });
    await openDaily(page);
    await lockSlider(page);
    await expect(shot(page)).toHaveAttribute('data-shot', 'plain', { timeout: 2500 });
  });

  test('a finished day loads the target only, not the animation', async ({ page }) => {
    await openDaily(page);
    await playRound(page);
    const files: string[] = [];
    page.on('request', (r) => files.push(r.url().split('/').pop() ?? ''));
    await page.reload();
    await expect(page.locator('.big strong')).toBeVisible();
    await page.waitForTimeout(800);
    expect(files.filter((f) => f.endsWith('.webp') && !f.startsWith('board_face'))).toEqual([]);
    expect(files.filter((f) => f.startsWith('scene-'))).toEqual([]);
  });
});

test.describe('results', () => {
  test('list every ring, and stay the same after a reload and a change of units', async ({ page }) => {
    await openDaily(page);
    await lockTyped(page, String(TRUTH));
    await nextButton(page).click();
    for (let i = 0; i < 4; i++) {
      await lockSlider(page);
      await nextButton(page).click();
    }
    const board = page.locator('.done .board');
    const label = await board.getAttribute('aria-label');
    expect(label).toContain('1: bullseye');
    const spots = () => board.locator('g > circle').evaluateAll((c) => c.map((e) => e.getAttribute('cx')));
    const before = await spots();
    await unitToggle(page, 'Metric').click();
    expect(await spots()).toEqual(before);
    await page.reload();
    await expect(board).toHaveAttribute('aria-label', label ?? '');
    expect(await spots()).toEqual(before);
  });

  test('copy puts the share card on the clipboard', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await openDaily(page);
    await playRound(page);
    await page.getByRole('button', { name: 'Copy result' }).click();
    await expect(page.getByText('Copied.')).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(await page.locator('#sh').inputValue());
  });
});

test.describe('layout of the reveal', () => {
  test('the caption never covers the stand, and nothing overflows', async ({ page }) => {
    await openDaily(page);
    await lockSlider(page);
    await shotSettled(page);
    const stage = await page.locator('.stage').boundingBox();
    const caption = await page.locator('.callout').boundingBox();
    if (!stage || !caption) throw new Error('nothing drawn');
    // the stand's feet end at 298 of 330
    expect(caption.y).toBeGreaterThanOrEqual(stage.y + (stage.height * 298) / 330 - 1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });

  test('the picture is on screen when the shot starts, even from the bottom of the page', async ({ page }) => {
    await openDaily(page);
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
    await lockSlider(page);
    await expect(page.locator('.stage')).toBeInViewport({ ratio: 0.95 });
  });
});
