import { expect, type Page, test } from '@playwright/test';
import questions from '../../data/questions.json' with { type: 'json' };
import { choose, lockSlider, modeToggle, nextButton, openDaily, playRound, TODAY, US_DAY, unitToggle } from './helpers';

const score = (page: Page) => page.locator('.big strong');
const startDaily = (page: Page) => page.getByRole('button', { name: 'Start daily' });
const isClip = (url: string) => url.endsWith('.m4a');

test.describe('what the results show', () => {
  test('every question in full, as it was asked, with its fact and a linked source', async ({ page }) => {
    await openDaily(page);
    const asked: string[] = [];
    for (let i = 0; i < 5; i++) {
      asked.push((await page.locator('#qh').textContent()) ?? '');
      await lockSlider(page);
      await nextButton(page).click();
    }
    await expect(page.locator('.rows h3')).toHaveText(asked);
    const rows = page.locator('.rows li');
    for (let i = 0; i < 5; i++) {
      await expect(rows.nth(i).locator('.d')).toContainText('Truth');
      await expect(rows.nth(i).locator('.d')).toContainText('You');
      await expect(rows.nth(i).locator('.bar')).toHaveCount(1);
    }
    // Not every question has a fact or a recorded source, but a day's five always have some of each.
    expect(await page.locator('.rows .fun').count()).toBeGreaterThan(0);
    const links = page.locator('.rows .src a');
    expect(await links.count()).toBeGreaterThan(0);
    for (const link of await links.all()) {
      await expect(link).toHaveAttribute('href', /^https?:\/\//);
      await expect(link).toHaveAttribute('target', '_blank');
    }
    // A line that only names a source is never passed off as a fact.
    await expect(page.locator('.rows .fun', { hasText: /^Source:/ })).toHaveCount(0);
  });

  test('no fact or source is on the page while a question is open', async ({ page }) => {
    await openDaily(page);
    await expect(page.locator('.fact, .fun, .src')).toHaveCount(0);
  });

  test('the questions follow the unit toggle', async ({ page }) => {
    await openDaily(page, US_DAY);
    await playRound(page);
    const prompts = page.locator('.rows h3');
    const us = await prompts.allTextContents();
    await choose(page, unitToggle(page, 'Metric'));
    const metric = await prompts.allTextContents();
    const inMetric = new Set(questions.questions.map((q) => q.presentations.metric.prompt));
    expect(metric.every((m) => inMetric.has(m))).toBe(true);
    expect(metric).not.toEqual(us);
  });

  for (const width of [320, 360, 899, 900, 1280]) {
    test(`nothing runs off the side at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await openDaily(page);
      await playRound(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(
        0,
      );
    });
  }
});

test.describe('the results address', () => {
  test('finishing the daily moves to it, and a reload stays there', async ({ page }) => {
    await openDaily(page);
    await expect(page).toHaveURL('/');
    const total = await playRound(page);
    await expect(page).toHaveURL('/#results');
    await page.reload();
    await expect(score(page)).toHaveText(String(total));
    await expect(page).toHaveURL('/#results');
  });

  test('coming back to the site after finishing starts on the results, in silence', async ({ page }) => {
    await openDaily(page);
    const total = await playRound(page);
    await page.goto('about:blank');
    const clips: string[] = [];
    page.on('request', (r) => isClip(r.url()) && clips.push(r.url()));
    await page.goto('/');
    await expect(score(page)).toHaveText(String(total));
    await expect(page).toHaveURL('/#results');
    expect(clips).toEqual([]);
    // The address was corrected in place, so Back leaves the site rather than looping.
    await page.goBack();
    await expect(page).toHaveURL('about:blank');
  });

  test('without a finished daily it opens the front door, and starts no clock', async ({ page }) => {
    await page.clock.setFixedTime(TODAY);
    await page.goto('/#results');
    await expect(startDaily(page)).toBeVisible();
    await expect(page).toHaveURL('/');
    await expect(page.locator('.laurel-timer')).toHaveAttribute('data-running', 'no');
  });

  test('halfway through a round it opens the resume gate', async ({ page }) => {
    await openDaily(page);
    await lockSlider(page);
    await nextButton(page).click();
    await expect(page.locator('.eyebrow').first()).toHaveText('Question 2 of 5');
    await page.goto('about:blank');
    await page.goto('/#results');
    await expect(page.getByRole('button', { name: 'Continue' })).toBeVisible();
    await expect(page).toHaveURL('/');
  });

  test('typed in while a question is open, it leaves the question alone', async ({ page }) => {
    await openDaily(page);
    await page.evaluate(() => {
      location.hash = 'results';
    });
    await expect(page).toHaveURL('/');
    await expect(page.locator('.eyebrow').first()).toHaveText('Question 1 of 5');
  });

  test('Back and Forward move between the results and the front door', async ({ page }) => {
    await openDaily(page);
    const total = await playRound(page);
    await page.goBack();
    await expect(page.getByRole('button', { name: 'See today’s results' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Practice round' })).toBeVisible();
    await page.goForward();
    await expect(score(page)).toHaveText(String(total));
    await page.goBack();
    await page.getByRole('button', { name: 'See today’s results' }).click();
    await expect(score(page)).toHaveText(String(total));
    await expect(page).toHaveURL('/#results');
  });

  test('practice from the results has the bare address, and Back returns to the results', async ({ page }) => {
    await openDaily(page);
    const total = await playRound(page);
    await page.getByRole('button', { name: 'Play a practice round' }).click();
    await expect(page.locator('.eyebrow').first()).toHaveText('Question 1 of 5');
    await expect(page).toHaveURL('/');
    await page.goBack();
    await expect(score(page)).toHaveText(String(total));
    await expect(page.locator('.meta')).toContainText('No. 5');
  });

  test('practice results are not the daily ones, and keep the bare address', async ({ page }) => {
    await openDaily(page);
    await choose(page, modeToggle(page, 'Practice'));
    await playRound(page);
    await expect(page.locator('.rows h3')).toHaveCount(5);
    await expect(page).toHaveURL('/');
  });

  test('the next day starts a new puzzle, even from the results address', async ({ page }) => {
    await openDaily(page);
    await playRound(page);
    await page.clock.setFixedTime(new Date(2026, 11, 21, 12));
    await page.reload();
    await expect(startDaily(page)).toBeVisible();
    await expect(page).toHaveURL('/');
    await startDaily(page).click();
    await expect(page.locator('.meta')).toContainText('No. 6');
    await expect(page.locator('.eyebrow').first()).toHaveText('Question 1 of 5');
  });
});
