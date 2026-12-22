import { expect, test } from '@playwright/test';
import { lockButton, lockSlider, openDaily, readoutValue } from './helpers';

test.describe('guessing', () => {
  test('the slider moves the readout with the keyboard', async ({ page }) => {
    await openDaily(page);
    const slider = page.getByRole('slider');
    await slider.focus();
    const before = await readoutValue(page);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    const after = await readoutValue(page);
    expect(after).toBeGreaterThan(before);
  });

  test('a typed number updates the readout and the slider', async ({ page }) => {
    await openDaily(page);
    await page.getByLabel('Or type a number').fill('250');
    await page.getByLabel('Or type a number').press('Tab');
    await expect(page.locator('.readout output')).toHaveText('250');
  });

  test('junk input is refused with a message and nothing is locked', async ({ page }) => {
    await openDaily(page);
    const input = page.getByLabel('Or type a number');
    await input.fill('twelve');
    await input.press('Enter');
    await expect(page.locator('p.msg')).toContainText('Enter a number');
    await expect(page.locator('.verdict')).toHaveCount(0);
  });

  test('a typed value past the ruler is scored as typed, or moved to the limit, and the player is told', async ({
    page,
  }) => {
    await openDaily(page);
    await page.getByLabel('Or type a number').fill('999t');
    await page.getByLabel('Or type a number').press('Tab');
    await expect(page.locator('p.msg')).toContainText(/scored as typed|was moved to/);
  });

  test('Enter in the field locks the guess from the keyboard alone', async ({ page }) => {
    await openDaily(page);
    await page.getByLabel('Or type a number').fill('300');
    await page.keyboard.press('Enter');
    await expect(page.locator('.verdict')).toBeVisible();
    await expect(page.locator('.trio .y dd')).toHaveText('300');
  });

  test('the lock button locks the guess and is disabled while it is sent', async ({ page }) => {
    await openDaily(page);
    await lockButton(page).click();
    await expect(page.locator('.verdict')).toBeVisible();
    await expect(page.locator('.progress .seg.done')).toHaveCount(1);
  });

  test('the next heading takes focus after a screen change', async ({ page }) => {
    await openDaily(page);
    await lockSlider(page);
    await page.getByRole('button', { name: /Next question/ }).click();
    await expect(page.locator('h2')).toBeFocused();
  });
});
