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
test.describe('the faces a layout is measured in', () => {
  /*
   * These measurements are only worth anything if the page is drawn in its own font. When the
   * faces came off a CDN the suite blocked them, so every layout above was measured in whatever
   * narrow face the machine owned -- and Linux, which owns none, laid the interface out wider
   * than any developer's Mac did. A face that failed to load would put that back silently, since
   * the measurements would simply be taken in a stand-in and still agree with each other.
   */
  test('the display face is loaded from this origin, with its width axis live', async ({ page }) => {
    const offOrigin: string[] = [];
    page.on('request', (r) => {
      if (/fonts\.(googleapis|gstatic)\.com/.test(r.url())) offOrigin.push(r.url());
    });
    await openDaily(page);

    const face = await page.evaluate(async () => {
      await document.fonts.ready;
      const probe = document.createElement('span');
      probe.style.cssText =
        'position:absolute;visibility:hidden;white-space:nowrap;font:800 40px "Bricolage Grotesque"';
      probe.textContent = 'BULLZEYE 1,200';
      document.body.append(probe);
      const wide = probe.getBoundingClientRect().width;
      probe.style.fontVariationSettings = '"wdth" 80';
      const narrow = probe.getBoundingClientRect().width;
      probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;font:800 40px "NoSuchFaceAnywhere"';
      const standIn = probe.getBoundingClientRect().width;
      probe.remove();
      return {
        ready: document.fonts.check('40px "Bricolage Grotesque"'),
        loaded: [...document.fonts].some((f) => f.family === 'Bricolage Grotesque' && f.status === 'loaded'),
        wide,
        narrow,
        standIn,
      };
    });

    expect(face.loaded, 'the display face is loaded, not merely declared').toBe(true);
    expect(face.ready, 'the display face is ready to draw with').toBe(true);
    expect(face.wide, 'the display face is the real one, not a stand-in').not.toBeCloseTo(face.standIn, 0);
    expect(face.narrow, 'the width axis still narrows it').toBeLessThan(face.wide);
    expect(offOrigin, 'no face is fetched off this origin').toEqual([]);
  });
});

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
