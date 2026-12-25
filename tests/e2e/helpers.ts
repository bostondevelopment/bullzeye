import { expect, type Locator, type Page } from '@playwright/test';
import answers from '../../data/answers.json' with { type: 'json' };
import calendar from '../../data/calendar.json' with { type: 'json' };
import questions from '../../data/questions.json' with { type: 'json' };
import scoring from '../../data/scoring.json' with { type: 'json' };
import { dailyIds } from '../../src/domain/calendar';
import { dayKey, puzzleNo, shiftKey } from '../../src/domain/dates';
import { placeRuler } from '../../src/domain/ruler';

/** Pinned clock: local noon on 20 December 2026, so the daily puzzle and its number are stable. */
export const TODAY = new Date(2026, 11, 20, 12);

/** Launch day: already played, so its questions never change. It has some with a US version and some without. */
export const US_DAY = new Date(2026, 11, 24, 12);

/**
 * The first day from the pinned one whose opening ruler, in the default units, covers 250 to 500, for tests
 * that type a plain number and expect it kept as typed. Searched for, not pinned: any change to the bank
 * deals different questions to every day.
 */
function dayForTypedHundreds(): Date {
  const { truthMinFraction: minFraction, truthMaxFraction: maxFraction } = scoring.scoring;
  let key = dayKey(0, TODAY);
  for (let i = 0; i < questions.questions.length * 50; i++) {
    const id = dailyIds(calendar, questions.questions, key, scoring.questionsPerPuzzle)[0];
    const q = questions.questions.find((x) => x.id === id);
    const truths = answers.answers.find((a) => a.id === id)?.truths;
    const system = q?.presentations.us ? 'us' : 'metric';
    const span = q?.presentations[system]?.span;
    const truth = truths?.[system]?.value;
    if (span && truth) {
      const ruler = placeRuler(truth, span, `daily|${key}|${id}|${system}`, { minFraction, maxFraction });
      if (ruler.minExp <= Math.log10(250) && ruler.maxExp >= Math.log10(500)) {
        const [y, m, d] = key.split('-').map(Number) as [number, number, number];
        return new Date(y, m - 1, d, 12);
      }
    }
    key = shiftKey(key, 1);
  }
  throw new Error('No day opens with a ruler that covers 250 to 500');
}

export const HUNDREDS_DAY = dayForTypedHundreds();

/**
 * Opens a daily puzzle, the pinned day's by default. Tests written around a particular question
 * pass the day that serves it. Nothing is fetched off this origin, fonts included, so a run never
 * depends on the network and never measures a layout in whatever face the machine happens to own.
 */
export async function openDaily(page: Page, day: Date = TODAY): Promise<void> {
  await page.clock.setFixedTime(day);
  // Settled content is what these tests wait on, below and in every caller, not the load event:
  // the intro mounts Bully's scene, so a test that deliberately stalls his art would otherwise
  // stall the navigation itself and never get here.
  await page.goto('./', { waitUntil: 'domcontentloaded' });
  // The game opens on its front door, so no clock starts until a player chooses a mode.
  await page.getByRole('button', { name: 'Start daily' }).click();
  await expect(page.locator('.meta')).toContainText(`No. ${puzzleNo(dayKey(0, day))}`);
  await expect(page.locator('h2').first()).toBeVisible();
}

/**
 * Clicks through the resume gate. Reopening a round already under way waits on `ready` so the
 * clock never starts by itself, so a reload mid-round needs this before the question is back.
 */
export async function resumeRound(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Continue' }).click();
}

export const lockButton = (page: Page) => page.getByRole('button', { name: /Lock in answer/ });
export const nextButton = (page: Page) => page.getByRole('button', { name: /Next question|See results/ });
/** These sit in the Settings panel, so they are found even while it is closed. Press them with choose(). */
export const unitToggle = (page: Page, name: 'US' | 'Metric') =>
  page
    .getByRole('navigation', { name: 'Units', includeHidden: true })
    .getByRole('button', { name, includeHidden: true });
export const modeToggle = (page: Page, name: 'Daily' | 'Practice') =>
  page
    .getByRole('navigation', { name: 'Game mode', includeHidden: true })
    .getByRole('button', { name, includeHidden: true });

/** Mode and units live in the Settings panel: open it, press the choice, and close it again if it is still open. */
export async function choose(page: Page, option: Locator): Promise<void> {
  const panel = page.getByRole('dialog', { name: 'Settings' });
  if (!(await panel.isVisible())) await page.getByRole('button', { name: 'Settings' }).click();
  await option.click();
  if (await panel.isVisible()) await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
}

/** The number shown in the readout, without thousands separators. */
export async function readoutValue(page: Page): Promise<number> {
  const text = (await page.locator('.readout output').textContent()) ?? '';
  return Number(text.replace(/,/g, ''));
}

/** Locks the current question with the typed value, pressing Enter in the field. */
export async function lockTyped(page: Page, value: string): Promise<void> {
  const input = page.getByLabel('Or type a number');
  await input.fill(value);
  await input.press('Enter');
  await expect(page.getByRole('heading', { level: 2 })).toBeVisible();
  await expect(page.locator('.verdict')).toBeVisible();
}

/**
 * Picks the middle of the ruler, since a question opens with nothing picked. Set on the slider rather than pressed on
 * the keyboard: focus moves to each new heading as it appears, and would take a key press landing at the same moment.
 */
export async function aimMiddle(page: Page): Promise<void> {
  await page.getByRole('slider').fill('500');
  await expect(lockButton(page)).toBeEnabled();
}

/** Locks the current question with the middle of the ruler. */
export async function lockSlider(page: Page): Promise<void> {
  await aimMiddle(page);
  await lockButton(page).click();
  await expect(page.locator('.verdict')).toBeVisible();
}

/** Plays a whole round: lock each question and move on. Returns the total shown on the results screen. */
export async function playRound(page: Page): Promise<number> {
  for (let i = 0; i < 5; i++) {
    await lockSlider(page);
    await nextButton(page).click();
  }
  const total = Number(await page.locator('.big strong').textContent());
  return total;
}

/** Waits until the shot has finished, whichever target is showing. While a question is open there is nothing to wait for. */
export async function shotSettled(page: Page): Promise<void> {
  await expect(page.locator('.shot')).toHaveAttribute('data-shot', /idle|done|plain/);
}

/** Waits for CSS animations (the pin drop, the bow) to finish, so contrast is measured on settled colours. */
export async function settleAnimations(page: Page): Promise<void> {
  if (await page.locator('.shot').count()) await shotSettled(page);
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => undefined))));
}
