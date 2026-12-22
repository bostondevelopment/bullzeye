import { expect, type Page, test } from '@playwright/test';
import { openDaily, playRound } from './helpers';

/**
 * The header's three signs, across the widths the game is actually played at.
 *
 * All of this is measured from the page rather than eyeballed, because every fault it guards
 * against was invisible to the tests that already existed and plain to anyone looking at the
 * screen. Each sign is a border-image frame with a great deal of border -- the streak's flame
 * alone is 52px of it -- over `box-sizing: border-box`, so a frame squeezed below its lettering
 * does not clip or wrap or scroll. The words are simply painted across the wood, and nothing
 * fails. The score was once crushed to 100px with 52px of room for 99px of text.
 */

const WIDE = [1920, 1600, 1440, 1280];
const MID = [1200, 1100, 1024, 960, 900];
const NARROW = [860, 800, 768, 700, 620];

/** Puts the scene up, which is the only state where the immersive header applies. */
async function play(page: Page, width: number): Promise<void> {
  await page.setViewportSize({ width, height: 900 });
  await openDaily(page);
  await expect(page.locator('.sign.score')).toBeVisible();
}

/** How far a sign's lettering reaches outside the painted frame, in pixels. 0 is a fit. */
async function spill(page: Page, sel: string): Promise<number> {
  return page.locator(sel).evaluate((s) => {
    const cs = getComputedStyle(s);
    const r = s.getBoundingClientRect();
    const left = r.left + parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft);
    const right = r.right - parseFloat(cs.borderRightWidth) - parseFloat(cs.paddingRight);
    let worst = 0;
    for (const c of s.children) {
      const cr = c.getBoundingClientRect();
      worst = Math.max(worst, Math.round(left - cr.left), Math.round(cr.right - right));
    }
    return worst;
  });
}

/**
 * Every piece of the header at once, so each can be checked against all the others.
 *
 * Checking named pairs is what let the worst of these through the first time: the summary screen
 * was audited for spill and for sideways overflow and passed both, while the score sign was being
 * drawn underneath the logo at every width from 620 up. Nothing is overlooked if everything is
 * compared with everything.
 */
async function clashes(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const parts: Record<string, string> = {
      logo: '.brand',
      score: '.sign.score',
      streak: '.sign.streak',
      countdown: '.laurel-timer',
      settings: '.iconbtn',
      roundLine: '.meta',
    };
    const boxes: [string, DOMRect][] = [];
    for (const [name, sel] of Object.entries(parts)) {
      const el = document.querySelector(sel);
      if (el) boxes.push([name, el.getBoundingClientRect()]);
    }
    const found: string[] = [];
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const [an, a] = boxes[i] as [string, DOMRect];
        const [bn, b] = boxes[j] as [string, DOMRect];
        if (!(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top)) {
          found.push(`${an} over ${bn}`);
        }
      }
    }
    return found;
  });
}

const boxOf = (page: Page, sel: string) =>
  page.locator(sel).evaluate((e) => {
    const r = e.getBoundingClientRect();
    return { l: r.left, r: r.right, t: r.top, b: r.bottom, cx: r.left + r.width / 2 };
  });

type Box = Awaited<ReturnType<typeof boxOf>>;
const hits = (a: Box, b: Box) => !(a.r <= b.l || b.r <= a.l || a.b <= b.t || b.b <= a.t);

test.describe('the header signs', () => {
  for (const width of [...WIDE, ...MID, ...NARROW, 560, 480, 390]) {
    test(`keep their lettering inside the painted wood at ${width}px`, async ({ page }) => {
      await play(page, width);
      expect(await spill(page, '.sign.score'), 'score').toBe(0);
      expect(await spill(page, '.sign.streak'), 'streak').toBe(0);
    });
  }

  for (const width of [1920, 1280, 1024, 768, 390]) {
    test(`fit the window without a sideways scrollbar at ${width}px`, async ({ page }) => {
      await play(page, width);
      const over = await page.evaluate((w) => document.documentElement.scrollWidth - w, width);
      expect(over).toBeLessThanOrEqual(0);
    });
  }
});

test.describe('the countdown', () => {
  for (const width of WIDE) {
    test(`stands on the middle of the window at ${width}px`, async ({ page }) => {
      await play(page, width);
      // The accuracy tray sits on the centre line and the countdown belongs directly above it.
      const timer = await boxOf(page, '.laurel-timer');
      const tray = await boxOf(page, '.legend-tray');
      expect(Math.abs(timer.cx - width / 2), 'off the middle of the window').toBeLessThanOrEqual(2);
      expect(Math.abs(timer.cx - tray.cx), 'off the accuracy tray').toBeLessThanOrEqual(2);
    });
  }
});

test.describe('nothing in the header sits on anything else', () => {
  for (const width of [...WIDE, ...MID, ...NARROW]) {
    test(`at ${width}px`, async ({ page }) => {
      await play(page, width);
      const meta = await boxOf(page, '.meta');
      for (const sel of ['.sign.score', '.sign.streak', '.laurel-timer']) {
        expect(hits(meta, await boxOf(page, sel)), `the round line is drawn over ${sel}`).toBe(false);
      }
      const timer = await boxOf(page, '.laurel-timer');
      for (const sel of ['.sign.score', '.sign.streak']) {
        expect(hits(timer, await boxOf(page, sel)), `the countdown is drawn over ${sel}`).toBe(false);
      }
    });
  }

  for (const width of [...WIDE, ...MID]) {
    test(`the streak keeps off the bird on the target at ${width}px`, async ({ page }) => {
      await play(page, width);
      /*
       * The bird is fetched a tick after the scene and appears when its first sprite decodes, so
       * it is waited for rather than skipped: a skipped test guards nothing, and the streak
       * landing on the bird is exactly the fault this is here to catch.
       *
       * Matched on the sprite's own name, not its folder. These runs are served from the build,
       * where `art/bird9/perch_right.webp` has been flattened and hashed to something like
       * `/assets/perch_right-Bu1PfoVG.webp`.
       */
      const bird = page.locator('g[data-bird="v9"] image');
      await expect(bird).toHaveAttribute('href', /perch_|landing_|takeoff_|flight_/, { timeout: 15000 });
      expect(hits(await boxOf(page, '.sign.streak'), await boxOf(page, 'g[data-bird="v9"] image'))).toBe(false);
    });
  }
});

test.describe('no two pieces of the header are drawn on each other', () => {
  // 320 is the narrowest phone ever shipped; 280 and 240 are only reachable by zooming a desktop
  // window a long way in, which is a real way to read a page.
  for (const width of [...WIDE, ...MID, ...NARROW, 560, 480, 414, 390, 360, 320, 280, 240]) {
    test(`while playing, at ${width}px`, async ({ page }) => {
      await play(page, width);
      expect(await clashes(page)).toEqual([]);
    });
  }

  // Reached by playing a whole round, because this screen had the worst of it and no test saw it.
  for (const width of [1920, 1440, 1280, 1024, 768, 620, 390, 320, 280]) {
    test(`on the results screen, at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await openDaily(page);
      await playRound(page);
      await expect(page.locator('.sign.score')).toBeVisible();
      expect(await clashes(page)).toEqual([]);
      expect(await spill(page, '.sign.score'), 'score').toBe(0);
      expect(await spill(page, '.sign.streak'), 'streak').toBe(0);
    });
  }
});

test.describe('the results screen header', () => {
  for (const width of [1920, 1440]) {
    test(`spreads across the window rather than the reading column at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await openDaily(page);
      await playRound(page);
      // It used to be capped at 720px with the page, which is what crushed it into the logo.
      const header = await boxOf(page, '.top');
      expect(header.r - header.l).toBeGreaterThan(width * 0.9);
    });
  }
});

/**
 * How much wider a sign is drawn than the widest sign's own lettering needs.
 *
 * Measured against the widest rather than against each sign's own width on purpose: stacked, the
 * two are deliberately given a common width so they read as a tidy column, which widens the
 * score by the ~37px the streak is longer. That is the design. What this has to catch is a sign
 * drawn far wider than any of them needs -- a plank running the width of the window.
 */
async function stretched(page: Page): Promise<number> {
  return page.evaluate(() => {
    const signs = [...document.querySelectorAll('.sign')];
    let widest = 0;
    const drawn: number[] = [];
    for (const sign of signs) {
      const copy = sign.cloneNode(true) as HTMLElement;
      copy.style.cssText += ';position:absolute;width:max-content;visibility:hidden';
      document.body.appendChild(copy);
      widest = Math.max(widest, copy.getBoundingClientRect().width);
      copy.remove();
      drawn.push(sign.getBoundingClientRect().width);
    }
    return Math.round(Math.max(...drawn) - widest);
  });
}

/*
 * Above the phone header, no sign is drawn wider than its own lettering.
 *
 * The phone header does stretch them, deliberately: its signs column is narrow, so a filled bar
 * reads as a bar. Reusing that at tablet widths drew the wood out into planks the width of the
 * window, which is the fault these widths exist to catch.
 */
test.describe('the signs are their own size', () => {
  for (const width of [...WIDE, ...MID, ...NARROW, 561]) {
    test(`while playing, at ${width}px`, async ({ page }) => {
      await play(page, width);
      expect(await stretched(page)).toBeLessThanOrEqual(1);
    });
  }
  for (const width of [1440, 1024, 860, 768, 620, 561]) {
    test(`on the results screen, at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await openDaily(page);
      await playRound(page);
      expect(await stretched(page)).toBeLessThanOrEqual(1);
    });
  }
});

test.describe('the settings button keeps the top-right corner', () => {
  for (const width of [...WIDE, ...MID, ...NARROW, 560, 480, 390, 360]) {
    test(`while playing, at ${width}px`, async ({ page }) => {
      await play(page, width);
      const gear = await boxOf(page, '.iconbtn');
      // Only the page's own gutter may sit between it and the edge.
      expect(width - gear.r, 'gap to the right edge').toBeLessThanOrEqual(24);
    });
  }
  for (const width of [1920, 1440, 1024, 768, 620, 390]) {
    test(`on the results screen, at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await openDaily(page);
      await playRound(page);
      const gear = await boxOf(page, '.iconbtn');
      expect(width - gear.r, 'gap to the right edge').toBeLessThanOrEqual(24);
    });
  }
});

/*
 * Centred wherever the three signs stand in a row, which is down to 900.
 *
 * Below that the score sits over the streak with the countdown beside the pair, and it is the
 * group that is centred, not the countdown: centring the countdown itself there would drive the
 * stack leftwards into the logo.
 */
test.describe('the countdown is centred below the wide widths too', () => {
  for (const width of MID) {
    test(`while playing, at ${width}px`, async ({ page }) => {
      await play(page, width);
      const timer = await boxOf(page, '.laurel-timer');
      expect(Math.abs(timer.cx - width / 2), 'off the middle of the window').toBeLessThanOrEqual(2);
    });
  }
});

/*
 * The header is one line at every width.
 *
 * Where three signs in a row stopped fitting, they were given a line of their own beneath the
 * logo. It fitted and nothing overlapped, so every other check here passed it -- but a header
 * that grows a second row is the wrong answer; the signs regroup into a stack beside the
 * countdown instead. One line means the signs sit level with the logo rather than below it.
 */
test.describe('the header never takes a second row', () => {
  const onOneLine = async (page: Page) => {
    const logo = await boxOf(page, '.brand');
    const signs = await boxOf(page, '.signs');
    const gear = await boxOf(page, '.iconbtn');
    return {
      signsBelowLogo: Math.round(signs.t - logo.b),
      gearBelowLogo: Math.round(gear.t - logo.b),
    };
  };
  for (const width of [...WIDE, ...MID, ...NARROW, 899, 820, 560, 480, 390, 360]) {
    test(`while playing, at ${width}px`, async ({ page }) => {
      await play(page, width);
      const { signsBelowLogo, gearBelowLogo } = await onOneLine(page);
      expect(signsBelowLogo, 'signs pushed below the logo').toBeLessThan(0);
      expect(gearBelowLogo, 'settings pushed below the logo').toBeLessThan(0);
    });
  }
  for (const width of [1440, 1024, 899, 860, 768, 620, 561, 390]) {
    test(`on the results screen, at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await openDaily(page);
      await playRound(page);
      const { signsBelowLogo, gearBelowLogo } = await onOneLine(page);
      expect(signsBelowLogo, 'signs pushed below the logo').toBeLessThan(0);
      expect(gearBelowLogo, 'settings pushed below the logo').toBeLessThan(0);
    });
  }
});

/*
 * Nothing in the header is pushed off the edge of the window.
 *
 * Overflow to the right lengthens the page and every check here would see it. Overflow to the
 * left does not: the content is simply outside the window, invisible and impossible to scroll
 * to, and the page measures as though nothing were wrong. That is how the signs came to start
 * at x = -41 at 200px while the clash, spill and overflow checks all passed.
 */
test.describe('nothing is pushed off the edge of the window', () => {
  const offscreen = (page: Page, width: number) =>
    page.evaluate((w) => {
      const out: string[] = [];
      for (const sel of ['.brand', '.sign.score', '.sign.streak', '.laurel-timer', '.iconbtn']) {
        const el = document.querySelector(sel);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        if (!r.width) continue;
        if (r.left < -1) out.push(`${sel} starts at ${Math.round(r.left)}`);
        if (r.right > w + 1) out.push(`${sel} ends at ${Math.round(r.right)}, past ${w}`);
      }
      return out;
    }, width);

  for (const width of [...WIDE, ...MID, ...NARROW, 560, 480, 390, 360, 320, 280]) {
    test(`while playing, at ${width}px`, async ({ page }) => {
      await play(page, width);
      expect(await offscreen(page, width)).toEqual([]);
    });
  }
  for (const width of [1440, 768, 561, 390, 320, 280]) {
    test(`on the results screen, at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await openDaily(page);
      await playRound(page);
      expect(await offscreen(page, width)).toEqual([]);
    });
  }
});
