import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { lockSlider, openDaily, playRound, settleAnimations } from './helpers';

/** WCAG 2.1 A and AA, with serious and critical violations failing the run. */
async function expectNoSeriousViolations(page: import('@playwright/test').Page, screen: string) {
  await settleAnimations(page);
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  const summary = serious.map((v) => `${v.id} (${v.impact}): ${v.nodes.length} node(s)`).join('; ');
  expect(serious, `${screen}: ${summary}`).toEqual([]);
}

test.describe('accessibility', () => {
  test('ask screen', async ({ page }) => {
    await openDaily(page);
    await expectNoSeriousViolations(page, 'ask');
  });

  test('reveal screen', async ({ page }) => {
    await openDaily(page);
    await lockSlider(page);
    await expectNoSeriousViolations(page, 'reveal');
  });

  test('results screen', async ({ page }) => {
    await openDaily(page);
    await playRound(page);
    await expectNoSeriousViolations(page, 'results');
  });

  test('the controls are named for screen readers', async ({ page }) => {
    await openDaily(page);
    await expect(page.getByRole('slider')).toHaveAccessibleName(/log scale/);
    await expect(page.getByRole('button', { name: 'Settings' })).toBeVisible();
    await expect(page.getByRole('list', { name: 'Accuracy rings', includeHidden: true })).toHaveCount(1);
    await expect(page.getByRole('button', { name: /Lock in answer/ })).toBeVisible();
  });
});
