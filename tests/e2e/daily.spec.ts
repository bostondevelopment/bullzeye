import { expect, test } from '@playwright/test';
import { HUNDREDS_DAY, lockButton, lockSlider, nextButton, openDaily, playRound, resumeRound, TODAY } from './helpers';

test.describe('daily puzzle', () => {
  test('shows five questions and starts at zero', async ({ page }) => {
    await openDaily(page);
    await expect(page.locator('.meta')).toContainText('No. 5');
    await expect(page.locator('.status .tot')).toHaveText('Score 0');
    await expect(page.locator('.eyebrow').first()).toHaveText('Question 1 of 5');
    await expect(page.locator('.progress .seg')).toHaveCount(5);
  });

  test('plays a full round to the results screen', async ({ page }) => {
    await openDaily(page);
    const total = await playRound(page);
    expect(total).toBeGreaterThan(0);
    expect(total).toBeLessThanOrEqual(500);
    await expect(page.locator('.rating')).not.toBeEmpty();
    await expect(page.locator('.rows li')).toHaveCount(5);
    await expect(page.locator('#sh')).toHaveValue(new RegExp(`^www\\.BullzEye\\.gg 🐮🏹🎯\\n${total}/500 #5\\n`));
  });

  test('a finished day survives a reload and is not counted twice', async ({ page }) => {
    await openDaily(page);
    const total = await playRound(page);
    await page.reload();
    await expect(page.locator('.big strong')).toHaveText(String(total));
    await expect(page.locator('.stats')).toContainText('Played');
    await expect(page.locator('.stats b').nth(2)).toHaveText('1');
    await expect(page.locator('.stats b').first()).toHaveText('1');
  });

  test('progress in the middle of a round is restored on reload', async ({ page }) => {
    await openDaily(page);
    await lockSlider(page);
    await nextButton(page).click();
    await lockSlider(page);
    await page.reload();
    await resumeRound(page);
    await expect(page.locator('.eyebrow').first()).toHaveText('Question 3 of 5');
    await expect(page.locator('.progress .seg.done')).toHaveCount(2);
  });

  test('a typed guess is locked as typed', async ({ page }) => {
    await openDaily(page, HUNDREDS_DAY);
    await page.getByLabel('Or type a number').fill('500');
    await page.getByLabel('Or type a number').press('Tab');
    await expect(page.locator('.readout output')).toHaveText('500');
    await lockButton(page).click();
    await expect(page.locator('.trio .y dd')).toHaveText('500');
    await expect(page.locator('.scoreline strong')).toHaveText(/^\+\d+$/);
  });

  test('the date and puzzle number are fixed by the clock', async ({ page }) => {
    await openDaily(page);
    expect(TODAY.getDate()).toBe(20);
    await expect(page.locator('.meta')).toContainText('Sun, Dec 20');
  });
});
