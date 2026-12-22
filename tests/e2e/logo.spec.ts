import { expect, test } from '@playwright/test';
import { openDaily } from './helpers';

/**
 * The painted sign, and the artwork it falls back to as the window narrows.
 *
 * The logo exists in three forms -- the full sign with its "Aim to Be Right" ribbon, the same
 * sign with the ribbon removed, and the bare target -- and which one a page shows is decided in
 * CSS alone, in one block in skin.css. These tests hold that decision to the widths it was
 * measured at, because the failure it replaces was silent: the old sign kept its tagline all the
 * way down to 56px wide, where it was an unreadable smudge, and nothing anywhere said so.
 *
 * The second test is the one that keeps the approach honest. Holding three `url()`s in custom
 * properties is only free because an unused one is never fetched; if that ever stopped being
 * true, a phone would quietly download the desktop sign as well.
 */

/** Width, the artwork it should resolve to, and the box that artwork is drawn in. */
const SLOTS: Array<[number, string, string]> = [
  [1440, 'ui_logo', '216x97'],
  [860, 'ui_logo', '155x70'],
  [768, 'ui_logo', '138x62'],
  [767, 'ui_logo_compact', '138x62'],
  [500, 'ui_logo_compact', '108x49'],
  [390, 'ui_logo_compact', '82x37'],
  [320, 'ui_mark', '32x32'],
  [300, 'ui_mark', '32x32'],
];

test.describe('the painted sign', () => {
  for (const [width, art, box] of SLOTS) {
    test(`shows ${art} at ${width}px, drawn ${box}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await openDaily(page);
      const brand = page.locator('.brand');
      const seen = await brand.evaluate((el) => {
        const cs = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return {
          art: cs.backgroundImage.match(/ui_[a-z_]+/)?.[0] ?? 'none',
          box: `${Math.round(r.width)}x${Math.round(r.height)}`,
        };
      });
      expect(seen).toEqual({ art, box });
    });
  }

  test('steps aside under 290px, where there is no room even for the target', async ({ page }) => {
    await page.setViewportSize({ width: 285, height: 800 });
    await openDaily(page);
    await expect(page.locator('.brand')).toBeHidden();
  });

  test('a page asks for one piece of it and no more', async ({ page }) => {
    const asked: string[] = [];
    // The built assets are hash-named, so match the stem rather than the whole filename, and
    // look for the compact one first: `ui_logo` is a prefix of it.
    page.on('request', (r) => {
      const m = r.url().match(/(ui_logo_compact|ui_logo|ui_mark)[-.]/);
      if (m?.[1]) asked.push(m[1]);
    });
    await page.setViewportSize({ width: 390, height: 800 });
    await openDaily(page);
    await page.waitForTimeout(600);
    expect(asked).toEqual(['ui_logo_compact']);
  });
});

test.describe('the sign away from the page', () => {
  test('the browser icons are declared once each and are really there', async ({ page }) => {
    await openDaily(page);
    const icons = await page
      .locator('link[rel="icon"], link[rel="apple-touch-icon"]')
      .evaluateAll((els) => els.map((e) => ({ rel: e.getAttribute('rel'), href: (e as HTMLLinkElement).href })));
    expect(icons.map((i) => i.rel)).toEqual(['icon', 'icon', 'apple-touch-icon']);
    for (const icon of icons) {
      const res = await page.request.get(icon.href);
      expect(res.status(), `${icon.href} should be served`).toBe(200);
    }
  });

  test('a shared link carries the sharing card, at an address a crawler can resolve', async ({ page }) => {
    await openDaily(page);
    const meta = async (sel: string) => page.locator(sel).first().getAttribute('content');
    // Absolute, because a crawler has no page to resolve a relative one against.
    expect(await meta('meta[property="og:image"]')).toMatch(/^https:\/\/.+\/social\.png$/);
    expect(await meta('meta[property="og:image:width"]')).toBe('1200');
    expect(await meta('meta[property="og:image:height"]')).toBe('630');
    expect(await meta('meta[property="og:image:alt"]')).toContain('Aim to Be Right');
    expect(await meta('meta[name="twitter:card"]')).toBe('summary_large_image');
  });
});
