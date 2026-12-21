import { expect, type Page, test } from '@playwright/test';
import { lockSlider, openDaily, playRound } from './helpers';

/** Design rule: no horizontal scroll at 360 px. Runs at 360 px in the mobile project. */
async function expectNoHorizontalScroll(page: Page, screen: string) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, `${screen} overflows horizontally by ${overflow}px`).toBeLessThanOrEqual(0);
}

test.describe('layout', () => {
  test('ask and reveal fit the screen', async ({ page }) => {
    await openDaily(page);
    await expectNoHorizontalScroll(page, 'ask');
    await lockSlider(page);
    await expectNoHorizontalScroll(page, 'reveal');
  });

  test('results fit the screen', async ({ page }) => {
    await openDaily(page);
    await playRound(page);
    await expectNoHorizontalScroll(page, 'results');
  });

  test('the ruler shows its tick labels', async ({ page }) => {
    await openDaily(page);
    expect(await page.locator('.tl').count()).toBeGreaterThanOrEqual(2);
    await expect(page.locator('.tl').first()).toBeVisible();
  });
});
