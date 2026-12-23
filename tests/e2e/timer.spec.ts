import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { aimMiddle, choose, lockButton, modeToggle, nextButton, readoutValue, TODAY } from './helpers';

/**
 * The countdown, end to end.
 *
 * The clock is faked and then stopped, so a thirty-second question takes no real time and every
 * reading is exact. It is stopped only once the puzzle is up: the API runs in the page, and reading
 * a response needs a task, so a clock paused before the first paint never lets the puzzle load.
 * A stopped clock hands out no frames either, and Preact defers its effects to a frame, so every
 * change of question is followed by winding the clock on a fiftieth of a second at a time until the
 * new countdown is wound up -- too little to cost it a whole second. Nothing else moves but
 * `tickTo`, and every reading is taken from the plaque rather than assumed.
 */

const emblem = (page: Page) => page.locator('.laurel-timer');
const clockFace = (page: Page) => page.locator('.lt-clock span');
const announcement = (page: Page) => page.locator('.laurel-timer [role="status"]');

/** Winds the clock on a step at a time until the plaque has been wound back to the full time. */
async function windUp(page: Page): Promise<void> {
  for (let i = 0; i < 200 && (await secondsShown(page)) !== 30; i++) await page.clock.runFor(20);
  await expect(clockFace(page)).toHaveText('0:30');
}

/** Opens today's daily puzzle and stops the clock on it. */
async function openTimed(page: Page): Promise<void> {
  await page.clock.install({ time: TODAY });
  await page.goto('./');
  // Past the front door first: the intro carries an h2 of its own, so waiting for one is not enough.
  await page.getByRole('button', { name: 'Start daily' }).click();
  await expect(page.locator('h2').first()).toBeVisible();
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 500));
}

/** Whole seconds showing on the plaque. */
async function secondsShown(page: Page): Promise<number> {
  const text = (await clockFace(page).textContent()) ?? '';
  const [minutes, seconds] = text.split(':');
  return Number(minutes) * 60 + Number(seconds);
}

/**
 * Runs the clock forward until the plaque reads exactly this many seconds left.
 *
 * It jumps to a second short of the mark and then creeps up on it, rather than running a flat
 * multiple of a second, because the plaque reads in whole seconds and the question may have been
 * a fraction of one old when the clock stopped: a flat run would carry that fraction into every
 * later reading and, after a few marks, step over one. The last short run is the frame Preact needs
 * to flush its effects -- a run that stops on the deadline itself leaves none, so the shot and the
 * announcement would still be waiting when the assertion looked for them.
 */
async function tickTo(page: Page, target: number): Promise<void> {
  const now = await secondsShown(page);
  expect(now).toBeGreaterThanOrEqual(target);
  if (now - target > 1) await page.clock.runFor((now - target - 1) * 1000);
  for (let i = 0; i < 40 && (await secondsShown(page)) > target; i++) await page.clock.runFor(50);
  await page.clock.runFor(100);
  expect(await secondsShown(page)).toBe(target);
}

/** Moves on to the next question and waits for its clock to be wound up. */
async function nextQuestion(page: Page): Promise<void> {
  await nextButton(page).click();
  await windUp(page);
}

test.describe('the countdown on a question', () => {
  test('counts down in step with the clock, a second at a time', async ({ page }) => {
    await openTimed(page);

    await tickTo(page, 25);
    await expect(clockFace(page)).toHaveText('0:25');

    await tickTo(page, 15);
    await expect(clockFace(page)).toHaveText('0:15');
  });

  test('turns amber at ten and red at five, and the laurels never disagree with the digits', async ({ page }) => {
    await openTimed(page);
    await expect(emblem(page)).toHaveAttribute('data-state', 'normal');

    await tickTo(page, 11);
    await expect(clockFace(page)).toHaveText('0:11');
    await expect(emblem(page)).toHaveAttribute('data-state', 'normal');

    await tickTo(page, 10);
    await expect(emblem(page)).toHaveAttribute('data-state', 'warning');

    await tickTo(page, 6);
    await expect(emblem(page)).toHaveAttribute('data-state', 'warning');

    await tickTo(page, 5);
    await expect(emblem(page)).toHaveAttribute('data-state', 'urgent');
  });

  test('stops the moment the player locks in, and does not drift to zero', async ({ page }) => {
    await openTimed(page);
    await tickTo(page, 22);

    await aimMiddle(page);
    await lockButton(page).click();
    await expect(page.locator('.verdict')).toBeVisible();

    // The arrow flies and the result is read: the clock must not keep running underneath it.
    await page.clock.runFor(60_000);
    await expect(clockFace(page)).toHaveText('0:22');
    await expect(emblem(page)).toHaveAttribute('data-running', 'no');
  });

  test('winds back to the full time for the next question', async ({ page }) => {
    await openTimed(page);
    await tickTo(page, 18);
    await aimMiddle(page);
    await lockButton(page).click();
    await nextQuestion(page);

    await expect(emblem(page)).toHaveAttribute('data-state', 'normal');
    await expect(emblem(page)).toHaveAttribute('data-running', 'yes');
  });

  test('is wound back on the results screen rather than left at the last reading', async ({ page }) => {
    await openTimed(page);
    for (let i = 0; i < 5; i++) {
      await tickTo(page, 20);
      await aimMiddle(page);
      await lockButton(page).click();
      await nextQuestion(page);
    }
    await expect(page.locator('.big strong')).toBeVisible();
    await expect(clockFace(page)).toHaveText('0:30');
    await expect(emblem(page)).toHaveAttribute('data-running', 'no');
  });
});

test.describe('running out of time', () => {
  test('fires Bully automatically with the answer standing on screen', async ({ page }) => {
    await openTimed(page);
    await aimMiddle(page);
    const standing = await readoutValue(page);

    await tickTo(page, 0);

    await expect(page.locator('.verdict')).toBeVisible();
    await expect(page.locator('.trio')).toContainText(standing.toLocaleString('en-US'));
  });

  test('holds the emblem at zero, in red, while the arrow is in the air', async ({ page }) => {
    await openTimed(page);
    await tickTo(page, 0);

    await expect(clockFace(page)).toHaveText('0:00');
    await expect(emblem(page)).toHaveAttribute('data-state', 'expired');
  });

  test('uses a number already typed in the box when it reads as one', async ({ page }) => {
    await openTimed(page);
    await aimMiddle(page);
    // Twice the middle of the ruler: a different guess, and still well inside it.
    const typed = Math.round((await readoutValue(page)) * 2);
    // Typed but never committed: no Enter, no blur, no click.
    await page.getByLabel('Or type a number').fill(String(typed));

    await tickTo(page, 0);

    await expect(page.locator('.verdict')).toBeVisible();
    await expect(page.locator('.trio')).toContainText(typed.toLocaleString('en-US'));
  });

  test('falls back to the last good guess when the box holds nonsense', async ({ page }) => {
    await openTimed(page);
    await aimMiddle(page);
    const standing = await readoutValue(page);
    await page.getByLabel('Or type a number').fill('about a bazillion');

    await tickTo(page, 0);

    await expect(page.locator('.verdict')).toBeVisible();
    await expect(page.locator('.trio')).toContainText(standing.toLocaleString('en-US'));
  });

  test('scores nothing, and says so, when nothing was ever picked', async ({ page }) => {
    await openTimed(page);
    await tickTo(page, 0);

    await expect(page.locator('.verdict')).toHaveText('No answer.');
    await expect(page.locator('.shot')).toHaveAttribute('data-reaction', 'miss');
    await expect(page.locator('.callout')).toHaveText('Time\u2019s up!');
    await expect(page.locator('.trio .y dd')).toHaveText('\u2014');
    await expect(page.locator('.pin.truth')).toHaveCount(1);
    await expect(page.locator('.pin.you')).toHaveCount(0);
    // The arrow goes all the way up and comes all the way back before the numbers show.
    await page.clock.runFor(4_000);
    await expect(page.locator('.scoreline')).toContainText('+0');
    await expect(page.locator('.scoreline')).toContainText('Accuracy 0');
    await expect(page.locator('.status .tot')).toHaveText('Score 0');
  });

  test('nonsense in the box with nothing picked is no answer either', async ({ page }) => {
    await openTimed(page);
    await page.getByLabel('Or type a number').fill('about a bazillion');
    await tickTo(page, 0);
    await expect(page.locator('.verdict')).toHaveText('No answer.');
  });

  test('a question that ran out while the page was closed scores nothing', async ({ page }) => {
    await openTimed(page);
    await page.clock.runFor(1_000);
    await page.goto('about:blank');
    await page.clock.runFor(40_000);
    await page.clock.resume();
    await page.goto('./');
    await expect(page.locator('.verdict')).toHaveText('No answer.');
    await expect(page.locator('.eyebrow').first()).toContainText('Question 1 of 5');
  });

  test('fires once when a lock and the deadline land together', async ({ page }) => {
    await openTimed(page);
    await tickTo(page, 1);

    // Lock in with a second to go, then let the deadline pass underneath the reveal. The guard has
    // to hold: a second shot here would answer question two with question one's guess.
    await aimMiddle(page);
    await lockButton(page).click();
    await expect(page.locator('.verdict')).toBeVisible();
    await page.clock.runFor(5_000);

    await expect(page.locator('.verdict')).toBeVisible();
    // One shot, so the screen after this one is question two and not question three.
    await nextQuestion(page);
    await expect(page.locator('.eyebrow').first()).toContainText('Question 2 of 5');
  });

  test('a round of questions that all run out still ends after five, not four', async ({ page }) => {
    await openTimed(page);
    for (let i = 0; i < 5; i++) {
      await expect(page.locator('.eyebrow').first()).toContainText(`Question ${i + 1} of 5`);
      await tickTo(page, 0);
      await expect(page.locator('.verdict')).toBeVisible();
      await nextQuestion(page);
    }
    // Nothing was ever picked, so the whole round is worth nothing.
    await expect(page.locator('.big strong')).toHaveText('0');
    await expect(page.locator('.rows .d').first()).toContainText('No answer');
    await expect(page.locator('.rows .d').first()).not.toContainText('You');
  });
});

test.describe('a tab in the background', () => {
  /** Hides or shows the page the way the browser does when a tab is switched away from. */
  async function setHidden(page: Page, hidden: boolean): Promise<void> {
    await page.evaluate((value) => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => value });
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        get: () => (value ? 'hidden' : 'visible'),
      });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
  }

  test('keeps counting while the page is hidden, and is right again on the way back', async ({ page }) => {
    await openTimed(page);
    await tickTo(page, 28);

    await setHidden(page, true);
    await page.clock.runFor(18_000);
    await setHidden(page, false);

    // No time is given back for being away.
    await expect(clockFace(page)).toHaveText('0:10');
  });

  test('takes the shot if the time ran out while the tab was away', async ({ page }) => {
    await openTimed(page);
    await setHidden(page, true);

    await page.clock.runFor(40_000);

    await expect(page.locator('.verdict')).toBeVisible();
  });
});

/**
 * Switches to practice, waits for its first question, and reports what its countdown reads.
 *
 * The clock has to run for this, unlike `nextQuestion`: opening the settings panel, pressing
 * Practice and closing it again are real interactions, and Preact answers them in frames that a
 * stopped clock never hands out. So real time passes here -- on a loaded machine, more than a
 * second of it -- and the practice countdown has already begun to tick by the time the clock is
 * stopped again.
 *
 * `windUp` cannot rescue that, and asking it to was the bug. It only ever winds forward, so a
 * countdown that has genuinely started can never be brought back to 0:30; it would spend its
 * whole budget of 200 steps and fail with the plaque reading 0:25. That is what failed both
 * tests below about one run in five, and only under load, which is why it looked like weather.
 *
 * So this waits for the practice question itself -- the badge under the header, as modes.spec
 * does -- and hands back whatever the countdown reads, for the tests to say what they mean.
 */
async function startPractice(page: Page): Promise<number> {
  await page.clock.resume();
  await choose(page, modeToggle(page, 'Practice'));
  await expect(page.locator('.meta')).toContainText('Practice round');
  await expect(page.locator('h2').first()).toBeVisible();
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 500));
  await page.clock.runFor(100); // the frame Preact needs, as everywhere else in this file
  await expect(emblem(page)).toHaveAttribute('data-running', 'yes');
  return secondsShown(page);
}

test.describe('practice is timed too', () => {
  test('starts a fresh countdown on a practice question', async ({ page }) => {
    await openTimed(page);
    // Run the daily most of the way down first, so a practice question that merely carried on
    // with what was left of it would be unmistakable. Reading 0:30 on its own never showed this:
    // the daily reads 0:30 at the start too, so the old assertion passed either way.
    await tickTo(page, 8);

    const shown = await startPractice(page);

    await expect(emblem(page)).toBeVisible();
    expect(shown, 'practice should start its own countdown, not inherit the 8s left on the daily').toBeGreaterThan(20);
    expect(shown).toBeLessThanOrEqual(30);
    await expect(emblem(page)).toHaveAttribute('data-running', 'yes');
  });

  test('fires on its own in practice, the same as in the daily', async ({ page }) => {
    await openTimed(page);
    await startPractice(page);

    await tickTo(page, 0);

    await expect(page.locator('.verdict')).toBeVisible();
    await expect(emblem(page)).toHaveAttribute('data-state', 'expired');
  });
});

test.describe('the emblem is reachable', () => {
  test('reports the time left as text, not only as a picture', async ({ page }) => {
    await openTimed(page);
    await tickTo(page, 5);
    await expect(page.getByRole('timer')).toHaveAttribute('aria-label', '5 seconds left');

    await tickTo(page, 1);
    await expect(page.getByRole('timer')).toHaveAttribute('aria-label', '1 second left');
  });

  test('announces the thresholds and the end, and nothing in between', async ({ page }) => {
    await openTimed(page);

    await tickTo(page, 15);
    await expect(announcement(page)).toHaveText('');

    await tickTo(page, 10);
    await expect(announcement(page)).toHaveText('10 seconds left');

    await tickTo(page, 7);
    await expect(announcement(page)).toHaveText('10 seconds left');

    await tickTo(page, 5);
    await expect(announcement(page)).toHaveText('5 seconds left');

    await tickTo(page, 0);
    await expect(announcement(page)).toContainText('Out of time');
  });

  test('leaves the keyboard alone: the field and the button still work under the clock', async ({ page }) => {
    await openTimed(page);
    await tickTo(page, 4); // the emblem is pulsing
    await aimMiddle(page);

    const typed = Math.round((await readoutValue(page)) * 3);
    const input = page.getByLabel('Or type a number');
    await input.focus();
    await input.fill(String(typed));
    await input.press('Enter');

    await expect(page.locator('.verdict')).toBeVisible();
    await expect(page.locator('.trio')).toContainText(typed.toLocaleString('en-US'));
  });
});

/** WCAG 2.1 A and AA, with serious and critical violations failing the run. */
async function expectNoSeriousViolations(page: Page, state: string): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  const summary = serious.map((v) => `${v.id} (${v.impact}): ${v.nodes.length} node(s)`).join('; ');
  expect(serious, `${state}: ${summary}`).toEqual([]);
}

test.describe('the warmer colours', () => {
  /**
   * Swept on the QA page rather than in a game, because the states have to stand still to be read
   * and axe needs a clock of its own: it runs on timers, and the stopped clock a game is played on
   * here hands out none. The emblems on that page are the same component in the same four states.
   */
  test('are still readable enough to pass a sweep, amber and red alike', async ({ page }) => {
    await page.goto('./#timer-qa');

    for (const state of ['normal', 'warning', 'urgent', 'expired']) {
      await expect(page.locator(`.laurel-timer[data-state="${state}"]`).first()).toBeVisible();
    }
    await expectNoSeriousViolations(page, 'the countdown QA page');
  });
});

test.describe('the artwork', () => {
  test('still reads the time when none of the paintings load', async ({ page }) => {
    await page.route('**/ui_timer_*.webp', (route) => route.abort());
    await openTimed(page);

    await expect(emblem(page)).toBeVisible();
    await expect(clockFace(page)).toBeVisible();
    await expect(clockFace(page)).toHaveText(/^0:\d\d$/);

    // The digits keep a dark plaque behind them, so they are never pale text on the open sky.
    const backing = await emblem(page).evaluate((el) => getComputedStyle(el).backgroundImage);
    expect(backing).toContain('gradient');
  });
});
