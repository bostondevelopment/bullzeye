import { expect, test } from '@playwright/test';
import { choose, lockSlider, nextButton, openDaily, readoutValue, unitToggle } from './helpers';

test.describe('units', () => {
  test('US is the default and is shown as pressed', async ({ page }) => {
    await openDaily(page);
    await expect(unitToggle(page, 'US')).toHaveAttribute('aria-pressed', 'true');
    await expect(unitToggle(page, 'Metric')).toHaveAttribute('aria-pressed', 'false');
  });

  test('toggling converts the estimate and back again without losing it', async ({ page }) => {
    await openDaily(page);
    let converted = 0;
    for (let i = 0; i < 5; i++) {
      const unit = page.locator('.readout .unit');
      const usUnit = (await unit.textContent())?.trim() ?? '';
      const usValue = await readoutValue(page);

      await choose(page, unitToggle(page, 'Metric'));
      const metricUnit = (await unit.textContent())?.trim() ?? '';
      if (metricUnit !== usUnit) {
        converted++;
        const metricValue = await readoutValue(page);
        expect(metricValue).not.toBeCloseTo(usValue, 0);
      }
      await choose(page, unitToggle(page, 'US'));
      expect(await readoutValue(page)).toBeCloseTo(usValue, -1);

      await lockSlider(page);
      await nextButton(page).click();
    }
    // The daily puzzle includes questions with a US version. This fails if the conversion never runs.
    expect(converted).toBeGreaterThan(0);
  });

  test('the chosen unit is remembered across reloads', async ({ page }) => {
    await openDaily(page);
    await choose(page, unitToggle(page, 'Metric'));
    await page.reload();
    // No answers yet, so nothing resumes: the intro is back and the choice has to be made again.
    await page.getByRole('button', { name: 'Start daily' }).click();
    await expect(page.locator('.meta')).toContainText('No. 5');
    await expect(unitToggle(page, 'Metric')).toHaveAttribute('aria-pressed', 'true');
  });

  test('the results list follows the unit toggle', async ({ page }) => {
    await openDaily(page);
    for (let i = 0; i < 5; i++) {
      await lockSlider(page);
      await nextButton(page).click();
    }
    const usTruths = await page.locator('.rows .d').allTextContents();
    await choose(page, unitToggle(page, 'Metric'));
    const metricTruths = await page.locator('.rows .d').allTextContents();
    expect(metricTruths).not.toEqual(usTruths);
    await choose(page, unitToggle(page, 'US'));
    expect(await page.locator('.rows .d').allTextContents()).toEqual(usTruths);
  });
});
