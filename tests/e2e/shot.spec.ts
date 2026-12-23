import { expect, type Page, test } from '@playwright/test';
import answers from '../../data/answers.json' with { type: 'json' };
import questions from '../../data/questions.json' with { type: 'json' };
import scoring from '../../data/scoring.json' with { type: 'json' };
import { dayKey, shiftKey } from '../../src/domain/dates';
import { pickIds } from '../../src/domain/pick';
import { placeRuler, type Ruler } from '../../src/domain/ruler';
import {
  choose,
  lockSlider,
  lockTyped,
  modeToggle,
  nextButton,
  openDaily,
  playRound,
  shotSettled,
  TODAY,
  unitToggle,
} from './helpers';

/**
 * Every guess below is worked out from one question's ruler, so these tests need a day whose
 * puzzle opens with that question. Which day that is cannot be pinned: pickIds shuffles the whole
 * bank for each date key, so adding questions deals this one to a different day. The day also has
 * to leave room for a miss, because the truth sits at a seeded point between 5% and 95% of the
 * ruler, and when it sits near one end no guess past that end is both far enough to fall off the
 * target and close enough to be accepted. Searching for a day that fits, rather than pinning one,
 * is what keeps these tests working as the bank grows.
 */
const QUESTION = 'mtngasherbrumi';
/** That question in US units, the default display system, on a ruler 4 decades wide. */
const TRUTH = answers.answers.find((a) => a.id === QUESTION)?.truths.us?.value ?? Number.NaN;
const SPAN_DECADES = 4;
const { halfLife, maxAccuracy, maxGuessOutsideRulerDecades, truthMinFraction, truthMaxFraction } = scoring.scoring;

/** Accuracy halves every `halfLife` of the ruler's width, and under 10 the arrow is off the target. */
const OFF_DECADES = SPAN_DECADES * halfLife * Math.log2(maxAccuracy / 10);

/** How far from the truth a guess may sit on one side and still be accepted, in decades. */
const roomPast = (ruler: Ruler, high: boolean) =>
  (high ? ruler.maxExp - Math.log10(TRUTH) : Math.log10(TRUTH) - ruler.minExp) + maxGuessOutsideRulerDecades;

const rulerOn = (key: string) =>
  placeRuler(TRUTH, SPAN_DECADES, `daily|${key}|${QUESTION}|us`, {
    minFraction: truthMinFraction,
    maxFraction: truthMaxFraction,
  });

/** The first day from the pinned one that serves the question with room to miss off either end. */
function dayForQuestion(): { day: Date; ruler: Ruler } {
  const ids = questions.questions.map((q) => q.id);
  // One day in `ids.length` opens with the question and about half of those place the ruler well,
  // so the search scales with the bank: fifty times the bank is ample headroom and costs nothing.
  const horizon = ids.length * 50;
  let key = dayKey(0, TODAY);
  for (let i = 0; i < horizon; i++) {
    if (pickIds(ids, key, scoring.questionsPerPuzzle)[0] === QUESTION) {
      const ruler = rulerOn(key);
      // A third of a decade of margin, so the misses below sit inside the accepted range, not on its edge.
      if ([true, false].every((high) => roomPast(ruler, high) > OFF_DECADES + 0.3)) {
        const [y, m, d] = key.split('-').map(Number) as [number, number, number];
        return { day: new Date(y, m - 1, d, 12), ruler };
      }
    }
    key = shiftKey(key, 1);
  }
  throw new Error(`No day within ${horizon} of ${dayKey(0, TODAY)} serves ${QUESTION} with room to miss`);
}

const { day: DAY, ruler: RULER } = dayForQuestion();

/** The guess that scores about this accuracy: accuracy halves every `halfLife` of this ruler's width. */
const guessFor = (accuracy: number, high = true) =>
  String(
    Number(
      (TRUTH * 10 ** ((high ? 1 : -1) * halfLife * SPAN_DECADES * Math.log2(maxAccuracy / accuracy))).toPrecision(6),
    ),
  );

/**
 * Off the target, but inside the slack allowed past the ruler's ends: halfway between the distance
 * where accuracy drops under 10 and the furthest guess still accepted on that side.
 */
const missGuess = (high: boolean) =>
  String(Number((TRUTH * 10 ** ((high ? 1 : -1) * ((OFF_DECADES + roomPast(RULER, high)) / 2))).toPrecision(6)));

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
    { name: 'navy', guess: guessFor(35), ring: 'navy', reaction: 'edge', says: 'Way wide', heard: 'navy ring' },
    { name: 'white', guess: guessFor(15), ring: 'white', reaction: 'edge', says: 'Wildly wide', heard: 'white ring' },
    { name: 'high miss', guess: missGuess(true), ring: 'off', reaction: 'miss', says: 'Whoops…', heard: 'flying over' },
    {
      name: 'low miss',
      guess: missGuess(false),
      ring: 'off',
      reaction: 'miss',
      says: 'Whoops…',
      heard: 'dropping below',
    },
  ];
  for (const c of cases) {
    test(`${c.name}: ring, reaction, caption and description agree`, async ({ page }) => {
      await openDaily(page, DAY);
      await lockTyped(page, c.guess);
      await expect(shot(page)).toHaveAttribute('data-ring', c.ring);
      await expect(shot(page)).toHaveAttribute('data-reaction', c.reaction);
      await shotSettled(page);
      await expect(shot(page)).toHaveAttribute('data-shot', 'done');
      await expect(page.locator('.callout.on')).toHaveText(c.says);
      await expect(picture(page)).toHaveAttribute('aria-label', new RegExp(c.heard));
      // the legend lights the same ring, and says so to screen readers
      await expect(page.locator('.tier.on')).toHaveCount(1);
      await expect(page.locator('.tier.on')).toHaveAttribute('data-ring', c.ring);
      await expect(page.locator('.tier[aria-current="true"]')).toContainText('your arrow');
    });
  }

  test('a score that rounds up across a ring says so', async ({ page }) => {
    await openDaily(page, DAY);
    await lockTyped(page, guessFor(79.7));
    await expect(shot(page)).toHaveAttribute('data-ring', 'blue');
    await expect(page.locator('.scoreline')).toContainText('Accuracy 80');
    await expect(page.locator('.note')).toContainText('79.');
  });
});

test.describe('waiting', () => {
  /** Measured on the page, not the screen: clicking a button may scroll. */
  const pictureBox = (page: Page) =>
    page.locator('.stage').evaluate((e) => {
      const r = e.getBoundingClientRect();
      return { x: r.x, y: Math.round(r.y + scrollY), width: r.width, height: r.height };
    });
  const ready = (page: Page) => expect(shot(page)).toHaveAttribute('data-art', 'ready');
  /** Where the bow is: it moves whenever Bully does. */
  const bow = (page: Page) =>
    page
      .locator('.scene')
      .evaluate((e) => [...e.querySelectorAll('g[transform]')].map((g) => g.getAttribute('transform')).join());

  test('Bully is above the question from the start, moving, with nothing given away', async ({ page }) => {
    await openDaily(page, DAY);
    await ready(page);
    await expect(shot(page)).toHaveAttribute('data-shot', 'idle');
    await expect(picture(page)).toHaveAttribute('aria-label', /waiting for your guess/);
    const stage = await pictureBox(page);
    const question = await page.locator('h2').evaluate((e) => e.getBoundingClientRect().y + scrollY);
    expect(stage.y + stage.height).toBeLessThanOrEqual(question);
    const before = await bow(page);
    await expect.poll(() => bow(page)).not.toBe(before);
    await expect(page.locator('.callout, .skip, .scene .cr')).toHaveCount(0);
    await page.locator('.scene').click({ position: { x: 60, y: 120 } }); // a tap does nothing yet
    await expect(shot(page)).toHaveAttribute('data-shot', 'idle');
  });

  test('the same picture stays up, in the same place, for the whole round', async ({ page }) => {
    await openDaily(page, DAY);
    await ready(page);
    await page.locator('.scene').evaluate((e) => e.setAttribute('data-same', 'yes'));
    const same = page.locator('.scene[data-same=yes]');
    for (let i = 0; i < 5; i++) {
      await expect(shot(page)).toHaveAttribute('data-shot', 'idle');
      await expect(page.locator('.scene .cr, .scene .offby')).toHaveCount(0); // nothing left from the last shot
      const before = await pictureBox(page);
      await lockSlider(page);
      await expect(same).toBeVisible();
      if (i === 0) expect(await pictureBox(page)).toEqual(before);
      await shotSettled(page);
      await expect(shot(page)).toHaveAttribute('data-shot', 'done');
      await nextButton(page).click();
      if (i < 4) await expect(same).toBeVisible();
    }
  });

  test('with reduced motion he stands still', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openDaily(page, DAY);
    await ready(page);
    const before = await bow(page);
    await page.waitForTimeout(600);
    expect(await bow(page)).toBe(before);
  });

  test('if his art fails once, he is back for a later question', async ({ page }) => {
    let broken = true;
    await page.route('**/head-*.webp', (route) => (broken ? route.abort() : route.continue()));
    await openDaily(page, DAY);
    await expect(shot(page)).toHaveAttribute('data-art', 'plain');
    await lockSlider(page);
    await expect(shot(page)).toHaveAttribute('data-shot', 'plain');
    broken = false;
    await nextButton(page).click();
    await ready(page);
    await expect(page.locator('.scene')).toBeVisible();
  });

  test('picture, question and button share one phone screen, and so does the score', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 660 }); // a 6.1 inch phone with the browser's bars showing
    await openDaily(page, DAY);
    for (const part of ['.stage', 'h2', 'input[type=range]', '#lock']) {
      await expect(page.locator(part)).toBeInViewport({ ratio: 1 });
    }
    await lockSlider(page);
    await shotSettled(page);
    const button = await page.locator('.actions').boundingBox();
    const score = await page.locator('.scoreline').boundingBox();
    expect((score?.y ?? 0) + (score?.height ?? 0)).toBeLessThanOrEqual(button?.y ?? 0);
    await expect(page.locator('.stage')).toBeInViewport({ ratio: 1 });
  });
});

test.describe('pace', () => {
  test('the numbers wait for the arrow, then the total counts them', async ({ page }) => {
    await openDaily(page, DAY);
    await lockTyped(page, String(TRUTH));
    await expect(page.locator('.answer.pending')).toHaveCount(1);
    await expect(page.locator('.status .tot')).toHaveText('Score 0');
    await shotSettled(page);
    await expect(page.locator('.answer.pending')).toHaveCount(0);
    await expect(page.locator('.status .tot')).not.toHaveText('Score 0');
  });

  test('Skip shows the result at once', async ({ page }) => {
    await openDaily(page, DAY);
    await lockSlider(page);
    await page.getByRole('button', { name: 'Skip' }).click();
    await expect(shot(page)).toHaveAttribute('data-shot', 'done', { timeout: 300 });
    await expect(page.locator('.answer.pending')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Skip' })).toHaveCount(0);
  });

  test('tapping the picture skips too', async ({ page }) => {
    await openDaily(page, DAY);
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
    await openDaily(page, DAY);
    await lockSlider(page);
    await page.getByRole('button', { name: 'Skip' }).click();
    await expect(page.locator('.answer.pending')).toHaveCount(0, { timeout: 300 });
    release();
    await shotSettled(page);
  });

  test('Next is on screen and works while the arrow is still flying', async ({ page }) => {
    await openDaily(page, DAY);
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
    await openDaily(page, DAY);
    await lockSlider(page);
    await choose(page, modeToggle(page, 'Practice'));
    await expect(page.locator('.eyebrow').first()).toHaveText('Question 1 of 5');
    await page.waitForTimeout(1500);
    await expect(shot(page)).toHaveAttribute('data-shot', 'idle');
    await expect(page.locator('.scene > g')).toHaveCount(1);
    await expect(page.locator('.callout')).toHaveCount(0);
  });

  test('reduced motion goes straight to the result', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openDaily(page, DAY);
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
    await openDaily(page, DAY);
    await expect.poll(() => [...new Set(seen)]).toEqual(['day']);
    await lockSlider(page);
    await expect(shot(page)).toHaveAttribute('data-shot', /playing|done/);
    expect(new Set(seen)).toEqual(new Set(['day']));
  });

  test('follows the theme, in the middle of a shot and after it', async ({ page }) => {
    await openDaily(page, DAY);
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
      await openDaily(page, DAY);
      await lockTyped(page, guessFor(65));
      await expect(shot(page)).toHaveAttribute('data-shot', 'plain');
      await expect(picture(page)).toHaveAttribute('aria-label', /light blue ring, above/);
      await expect(page.locator('.callout.on')).toHaveText('On the board');
      await expect(page.locator('.tier.on')).toHaveAttribute('data-ring', 'blue');
      await expect(page.locator('.answer.pending')).toHaveCount(0);
      await nextButton(page).click();
      await expect(page.locator('.eyebrow').first()).toHaveText('Question 2 of 5');
    });
  }

  test('if it is slow, the reveal does not wait for it', async ({ page }) => {
    // the animation's art is slow; the painted interface (ui_*) is not part of this test
    await page.route(/\/(?!ui_)[^/]+\.webp$/, async (route) => {
      await new Promise((r) => setTimeout(r, 6000));
      await route.continue().catch(() => undefined);
    });
    await openDaily(page, DAY);
    await lockSlider(page);
    await expect(shot(page)).toHaveAttribute('data-shot', 'plain', { timeout: 2500 });
  });

  test('a finished day loads the target only, not the animation', async ({ page }) => {
    await openDaily(page, DAY);
    await playRound(page);
    const files: string[] = [];
    page.on('request', (r) => files.push(r.url().split('/').pop() ?? ''));
    await page.reload();
    await expect(page.locator('.big strong')).toBeVisible();
    await page.waitForTimeout(800);
    // the painted interface (ui_*) is part of the page; the animation's art is not fetched
    expect(files.filter((f) => f.endsWith('.webp') && !f.startsWith('board_face') && !f.startsWith('ui_'))).toEqual([]);
    expect(files.filter((f) => f.startsWith('scene-'))).toEqual([]);
  });
});

test.describe('results', () => {
  test('list every ring, and stay the same after a reload and a change of units', async ({ page }) => {
    await openDaily(page, DAY);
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
    await choose(page, unitToggle(page, 'Metric'));
    expect(await spots()).toEqual(before);
    await page.reload();
    await expect(board).toHaveAttribute('aria-label', label ?? '');
    expect(await spots()).toEqual(before);
  });

  test('copy puts the share card on the clipboard', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await openDaily(page, DAY);
    await playRound(page);
    await page.getByRole('button', { name: 'Copy result' }).click();
    await expect(page.getByText('Copied.')).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(await page.locator('#sh').inputValue());
  });
});

test.describe('layout of the reveal', () => {
  test('the caption never covers the stand, and nothing overflows', async ({ page }) => {
    await openDaily(page, DAY);
    await lockSlider(page);
    await shotSettled(page);
    const caption = await page.locator('.callout').boundingBox();
    if (!caption) throw new Error('nothing drawn');
    // whether it hangs under the picture (small screens) or stands in the grass (large ones), it is clear of the target and its stand
    const parts = await page
      .locator('.scene image[href*="board_face"], .scene image[href*="stand_"]')
      .evaluateAll((es) => es.map((e) => e.getBoundingClientRect().toJSON() as DOMRect));
    expect(parts.length).toBeGreaterThan(0);
    for (const r of parts) {
      const apart =
        caption.x >= r.right ||
        caption.x + caption.width <= r.left ||
        caption.y >= r.bottom ||
        caption.y + caption.height <= r.top;
      expect(apart).toBe(true);
    }
    const eyebrow = await page.locator('.eyebrow').boundingBox();
    expect(caption.y + caption.height).toBeLessThanOrEqual(eyebrow?.y ?? 0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });

  test('the picture is on screen when the shot starts, even from the bottom of the page', async ({ page }) => {
    await openDaily(page, DAY);
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
    await lockSlider(page);
    await expect(page.locator('.stage')).toBeInViewport({ ratio: 0.95 });
  });
});

test.describe('interface art', () => {
  test('if the painted interface cannot load, every value and control still works', async ({ page }) => {
    await page.route('**/ui_*.webp', (route) => route.abort());
    await openDaily(page, DAY);
    await expect(page.locator('.status .tot')).toHaveText('Score 0');
    await expect(page.getByRole('button', { name: 'Settings' })).toBeVisible();
    await lockTyped(page, guessFor(85, false));
    await shotSettled(page);
    await expect(page.locator('.tier.on')).toHaveAttribute('data-ring', 'red');
    await expect(page.locator('.status .tot')).not.toHaveText('Score 0');
  });

  test('the legend waits for the arrow before lighting a ring', async ({ page }) => {
    await openDaily(page, DAY);
    await expect(page.locator('.tier.on')).toHaveCount(0);
    await lockTyped(page, String(TRUTH));
    await expect(page.locator('.answer.pending')).toHaveCount(1);
    await expect(page.locator('.tier.on')).toHaveCount(0);
    await shotSettled(page);
    await expect(page.locator('.tier.on.perfect')).toHaveAttribute('data-ring', 'gold');
  });

  test('Night in Settings switches the page and the scenery, and is remembered', async ({ page }) => {
    await openDaily(page, DAY);
    await choose(page, page.getByRole('navigation', { name: 'Day or night' }).getByRole('button', { name: 'Night' }));
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await lockSlider(page);
    await expect(page.locator('.scene g:not([display="none"]) > image[href*="env_scene_night"]')).toHaveCount(1);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });

  test('Settings opens from the keyboard and Escape returns focus to its button', async ({ page }) => {
    await openDaily(page, DAY);
    const button = page.getByRole('button', { name: 'Settings' });
    await button.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Settings' })).toBeHidden();
    await expect(button).toBeFocused();
  });

  test('Settings links to a FAQ that explains scoring, and Back returns to the settings', async ({ page }) => {
    await openDaily(page, DAY);
    await expect(page.getByText(/log scale|halves your score/)).toHaveCount(0); // the explanation lives in the FAQ now
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('button', { name: /How it works/ }).click();
    const faq = page.getByRole('dialog', { name: 'How it works' });
    await expect(faq).toBeVisible();
    await expect(faq).toContainText('how close your guess lands to the correct answer on the ruler');
    await expect(faq.getByRole('listitem')).toHaveCount(6);
    await expect(faq.getByText('How it works', { exact: true })).toBeInViewport(); // opens at its top
    await page.getByRole('button', { name: 'Back' }).click();
    await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
    // closing from the FAQ opens on the settings next time
    await page.getByRole('button', { name: /How it works/ }).click();
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Settings' }).click();
    await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
  });

  test('the result calls the true value the Answer', async ({ page }) => {
    await openDaily(page, DAY);
    await lockTyped(page, guessFor(85, false));
    await expect(page.locator('.trio .t dt')).toHaveText('Answer');
    await expect(page.locator('.pin.truth .chip')).toContainText('Answer');
    await expect(page.getByText(/^Truth\b/)).toHaveCount(0);
  });
});

test.describe('the immersive layout', () => {
  const inView = (page: Page, selector: string) =>
    page.locator(selector).evaluate((e) => {
      const r = e.getBoundingClientRect();
      return r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth;
    });

  test('a laptop answers and reads the result without scrolling, with the archer and target far apart', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await openDaily(page, DAY);
    await expect(shot(page)).toHaveAttribute('data-art', 'ready');
    for (const s of ['.stage', 'h2', 'input[type=range]', '#lock']) expect(await inView(page, s)).toBe(true);
    const box = await page.locator('.scene').getAttribute('viewBox');
    const width = Number(box?.split(' ')[2]);
    expect(width).toBeGreaterThan(700); // the scene widens instead of being stretched
    await lockSlider(page);
    await shotSettled(page);
    expect(await page.evaluate(() => scrollY)).toBe(0); // nothing scrolled away from the shot
    for (const s of ['.stage', '.scoreline', '.trio', '.rulerbox', '.fact', '.tier.on', '.actions.stay button']) {
      expect(await inView(page, s)).toBe(true);
    }
  });

  test('resizing during the flight still lands the same arrow', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openDaily(page, DAY);
    await lockSlider(page);
    await page.setViewportSize({ width: 1024, height: 768 });
    await shotSettled(page);
    const ring = await shot(page).getAttribute('data-ring');
    expect(ring).toBeTruthy();
    await expect(page.locator('.tier.on')).toHaveAttribute('data-ring', ring ?? '');
    await page.setViewportSize({ width: 1920, height: 1080 });
    await expect(shot(page)).toHaveAttribute('data-ring', ring ?? '');
    await expect(page.locator('.scene .offby, .scene .cr').first()).toBeAttached();
  });
});
