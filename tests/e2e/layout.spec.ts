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

/**
 * The hint inside the guess field, at the widths that used to cut it off.
 *
 * The label above the field is clipped to a pixel for screen readers, so this placeholder is the
 * only visible sign that a number can be typed at all. It was being crushed: the two-column ask
 * layout held the row to one line, and `min-width: 0` let the field shrink to 92px while the hint
 * wanted 130, so it read "Or type 1" and the box looked decorative. Nothing failed -- an input
 * clips its own placeholder in silence -- so this measures the text against the box it is drawn
 * in, rather than trusting that it looks right at the two widths anyone thinks to check.
 */
test.describe('the guess field says what it takes', () => {
  for (const width of [1440, 1280, 1024, 900, 820, 768, 700, 620, 480, 430, 390, 360, 320]) {
    test(`its hint is not cut off at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await openDaily(page);
      const field = page.locator('.entryrow input');
      const fit = await field.evaluate((el: HTMLInputElement) => {
        const cs = getComputedStyle(el);
        const inner =
          el.getBoundingClientRect().width -
          Number.parseFloat(cs.paddingLeft) -
          Number.parseFloat(cs.paddingRight) -
          Number.parseFloat(cs.borderLeftWidth) -
          Number.parseFloat(cs.borderRightWidth);
        const ctx = document.createElement('canvas').getContext('2d');
        if (!ctx) throw new Error('no canvas context');
        // The hint is drawn in its own face, not the mono one the typed number uses, so measure
        // it with the pseudo-element's styles rather than the field's.
        const ph = getComputedStyle(el, '::placeholder');
        ctx.font = `${ph.fontWeight} ${ph.fontSize} ${ph.fontFamily}`;
        return {
          hint: el.placeholder,
          needs: Math.ceil(ctx.measureText(el.placeholder).width),
          room: Math.round(inner),
        };
      });
      expect(fit.needs, `"${fit.hint}" needs ${fit.needs}px and has ${fit.room}px`).toBeLessThanOrEqual(fit.room);
    });
  }
});
