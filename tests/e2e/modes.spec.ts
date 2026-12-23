import { expect, test } from '@playwright/test';
import { choose, modeToggle, openDaily, playRound } from './helpers';

test.describe('practice mode', () => {
  test('switches to practice and says it does not count toward the streak', async ({ page }) => {
    await openDaily(page);
    await choose(page, modeToggle(page, 'Practice'));
    await expect(page.locator('.meta')).toContainText('Practice round');
    await expect(modeToggle(page, 'Practice')).toHaveAttribute('aria-pressed', 'true');
    await expect(modeToggle(page, 'Daily')).toHaveAttribute('aria-pressed', 'false');
  });

  test('a practice round does not change the daily streak', async ({ page }) => {
    await openDaily(page);
    await playRound(page);
    await page.getByRole('button', { name: 'Play a practice round' }).click();
    await choose(page, modeToggle(page, 'Practice'));
    await playRound(page);
    await page.getByRole('button', { name: 'Back to daily' }).click();
    await expect(page.locator('.stats b').nth(2)).toHaveText('1');
  });

  test('practice rounds are not saved, so reload starts a fresh one', async ({ page }) => {
    await openDaily(page);
    await choose(page, modeToggle(page, 'Practice'));
    await playRound(page);
    // The practice round was never saved, but the daily question it was started from was opened,
    // so the reload resumes that instead of offering the intro again.
    await page.reload();
    await expect(page.locator('.meta')).toContainText('No. 5');
    await expect(page.locator('.status .tot')).toHaveText('Score 0');
  });
});
