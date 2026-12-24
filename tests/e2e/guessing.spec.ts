import { expect, type Page, test } from '@playwright/test';
import {
  aimMiddle,
  choose,
  HUNDREDS_DAY,
  lockButton,
  lockSlider,
  nextButton,
  openDaily,
  readoutValue,
  unitToggle,
} from './helpers';

test.describe('before there is an answer', () => {
  const slider = (page: Page) => page.getByRole('slider');
  const readout = (page: Page) => page.locator('.readout output');

  /** Presses the ruler this far along it, 0 to 1. */
  async function pressAt(page: Page, along: number): Promise<void> {
    const box = await slider(page).boundingBox();
    if (!box) throw new Error('no slider');
    const position = { x: 14 + (box.width - 28) * along, y: box.height / 2 };
    await slider(page).click({ position });
  }

  test('nothing is selected and nothing can be locked in', async ({ page }) => {
    await openDaily(page);
    await expect(readout(page)).toHaveText('\u2014');
    await expect(slider(page)).toHaveClass('unset');
    await expect(slider(page)).toHaveAttribute('aria-valuetext', 'No answer yet');
    await expect(lockButton(page)).toBeDisabled();
    await page.getByLabel('Or type a number').press('Enter');
    await expect(page.locator('.verdict')).toHaveCount(0);
  });

  for (const along of [0.2, 0.5, 0.8]) {
    test(`one press on the ruler picks the number under it, ${along * 100}% along`, async ({ page }) => {
      await openDaily(page);
      await pressAt(page, along);
      await expect(slider(page)).not.toHaveClass('unset');
      expect(Math.abs(Number(await slider(page).inputValue()) - along * 1000)).toBeLessThanOrEqual(5);
      expect(await readoutValue(page)).toBeGreaterThan(0);
      await expect(lockButton(page)).toBeEnabled();
    });
  }

  /** The middle of the handle while it waits, on the page. */
  async function waitingHandle(page: Page): Promise<{ x: number; y: number; width: number }> {
    const box = await slider(page).boundingBox();
    if (!box) throw new Error('no slider');
    return { x: box.x + 14, y: box.y + box.height / 2, width: box.width - 28 };
  }

  test('the handle is there from the start, at the left end of the line', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openDaily(page);
    await expect(slider(page)).toHaveValue('0');
    // It rides on the ruler's own line rather than on one of its own.
    const h = await waitingHandle(page);
    const axis = await page.locator('.axis').boundingBox();
    expect(Math.abs((axis?.y ?? 0) + 1 - h.y)).toBeLessThanOrEqual(1);
    // Looked at rather than asked for, since a browser will not report the style of a slider's handle: the left end
    // of the ruler looks different once the handle has gone somewhere else.
    const leftEnd = () => page.screenshot({ clip: { x: h.x - 14, y: h.y - 17, width: 28, height: 12 } });
    const waiting = await leftEnd();
    await pressAt(page, 0.8);
    expect((await leftEnd()).equals(waiting)).toBe(false);
  });

  test('tapping the waiting handle picks nothing, even with a shaky finger', async ({ page }) => {
    await openDaily(page);
    const h = await waitingHandle(page);
    await page.mouse.click(h.x, h.y);
    await page.mouse.move(h.x + 3, h.y);
    await page.mouse.down();
    await page.mouse.move(h.x + 6, h.y);
    await page.mouse.up();
    await expect(readout(page)).toHaveText('\u2014');
    await expect(slider(page)).toHaveValue('0');
    await expect(lockButton(page)).toBeDisabled();
  });

  for (const [from, start] of [
    ['the waiting handle', 0],
    ['the bare ruler', 0.3],
  ] as const) {
    test(`dragging from ${from} carries the handle with it`, async ({ page }) => {
      await openDaily(page);
      const h = await waitingHandle(page);
      await page.mouse.move(h.x + h.width * start, h.y);
      await page.mouse.down();
      await page.mouse.move(h.x + h.width * 0.7, h.y + 60, { steps: 6 }); // a drag may wander off the line
      await page.mouse.up();
      expect(Math.abs(Number(await slider(page).inputValue()) - 700)).toBeLessThanOrEqual(5);
      // And once set, the handle can be picked up again.
      await page.mouse.move(h.x + h.width * 0.7, h.y);
      await page.mouse.down();
      await page.mouse.move(h.x + h.width * 0.4, h.y, { steps: 6 });
      await page.mouse.up();
      expect(Math.abs(Number(await slider(page).inputValue()) - 400)).toBeLessThanOrEqual(8);
    });
  }

  test('the numbers under the ruler can be pressed too, before and after there is an answer', async ({ page }) => {
    await openDaily(page);
    for (const label of [page.locator('.tl').first(), page.locator('.tl').last()]) {
      const box = await label.boundingBox();
      const h = await waitingHandle(page);
      if (!box) throw new Error('no label');
      const x = box.x + box.width / 2;
      await page.mouse.click(x, box.y + box.height - 3);
      const want = ((x - h.x) / h.width) * 1000;
      expect(Math.abs(Number(await slider(page).inputValue()) - want)).toBeLessThanOrEqual(5);
    }
  });

  test('pressing the ruler replaces a number still being typed, by mouse or by touch', async ({ page, hasTouch }) => {
    await openDaily(page);
    const typed = page.getByLabel('Or type a number');
    await typed.fill('300');
    const h = await waitingHandle(page);
    const x = h.x + h.width * 0.8;
    if (hasTouch) await page.touchscreen.tap(x, h.y);
    else await page.mouse.click(x, h.y);
    await expect(typed).toHaveValue('');
    expect(Math.abs(Number(await slider(page).inputValue()) - 800)).toBeLessThanOrEqual(5);
  });

  test('a press hands the arrow keys to the slider', async ({ page }) => {
    await openDaily(page);
    await pressAt(page, 0.5);
    await expect(slider(page)).toBeFocused();
    const before = Number(await slider(page).inputValue());
    await page.keyboard.press('PageUp');
    expect(Number(await slider(page).inputValue())).toBeGreaterThan(before);
  });

  test('with reduced motion the waiting handle keeps still', async ({ page }) => {
    const nudge = () => slider(page).evaluate((e) => getComputedStyle(e).getPropertyValue('--nudge'));
    await openDaily(page);
    expect(await nudge()).toContain('nudge');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(await nudge()).toBe('none');
  });

  test('a number in the box is enough to lock in', async ({ page }) => {
    await openDaily(page, HUNDREDS_DAY);
    await page.getByLabel('Or type a number').fill('300');
    await lockButton(page).click();
    await expect(page.locator('.trio .y dd')).toHaveText('300');
  });

  test('changing units does not invent an answer, and the next question starts bare too', async ({ page }) => {
    await openDaily(page);
    await choose(page, unitToggle(page, 'Metric'));
    await expect(readout(page)).toHaveText('\u2014');
    await lockSlider(page);
    await nextButton(page).click();
    await expect(readout(page)).toHaveText('\u2014');
    await expect(lockButton(page)).toBeDisabled();
  });
});

test.describe('guessing', () => {
  test('the slider moves the readout with the keyboard', async ({ page }) => {
    await openDaily(page);
    const slider = page.getByRole('slider');
    await aimMiddle(page);
    await slider.focus();
    const before = await readoutValue(page);
    const start = Number(await slider.inputValue());
    // Every press counts, even where a step is too small to change the rounded answer.
    for (let i = 1; i <= 50; i++) {
      await page.keyboard.press('ArrowRight');
      expect(Number(await slider.inputValue())).toBe(start + i);
    }
    expect(await readoutValue(page)).toBeGreaterThan(before);
    await page.keyboard.press('ArrowLeft');
    expect(Number(await slider.inputValue())).toBe(start + 49);
  });

  test('a typed number updates the readout and the slider', async ({ page }) => {
    await openDaily(page, HUNDREDS_DAY);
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
    await openDaily(page, HUNDREDS_DAY);
    await page.getByLabel('Or type a number').fill('300');
    await page.keyboard.press('Enter');
    await expect(page.locator('.verdict')).toBeVisible();
    await expect(page.locator('.trio .y dd')).toHaveText('300');
  });

  test('the lock button locks the guess and is disabled while it is sent', async ({ page }) => {
    await openDaily(page);
    await aimMiddle(page);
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
