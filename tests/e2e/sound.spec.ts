import { expect, type Page, test } from '@playwright/test';
import { choose, lockSlider, openDaily, shotSettled } from './helpers';

const soundToggle = (page: Page, name: 'On' | 'Off') =>
  page
    .getByRole('navigation', { name: 'Sound', includeHidden: true })
    .getByRole('button', { name, exact: true, includeHidden: true });
const isClip = (url: string) => url.endsWith('.m4a');

test('sound is on until it is turned off in Settings, and the choice is remembered', async ({ page }) => {
  await openDaily(page);
  await expect(soundToggle(page, 'On')).toHaveAttribute('aria-pressed', 'true');
  await choose(page, soundToggle(page, 'Off'));
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(soundToggle(page, 'Off')).toHaveAttribute('aria-pressed', 'true');
  await choose(page, soundToggle(page, 'On'));
  await expect(soundToggle(page, 'On')).toHaveAttribute('aria-pressed', 'true');
});

test('nothing is downloaded before the first tap, or at all with the sound off', async ({ page }) => {
  const clips: string[] = [];
  page.on('request', (r) => isClip(r.url()) && clips.push(r.url()));
  await page.goto('./');
  expect(clips).toEqual([]);
  await page.evaluate(() => localStorage.setItem('bullzeye:sound:v1', 'off'));
  await page.reload();
  await page.getByRole('button', { name: 'Start daily' }).click();
  await lockSlider(page);
  expect(clips).toEqual([]);
  await choose(page, soundToggle(page, 'On'));
  await expect.poll(() => clips.length).toBeGreaterThan(0);
});

test('a shot plays out the same when the sounds cannot be fetched', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/\.m4a$/, (r) => r.abort());
  await openDaily(page);
  await lockSlider(page);
  await shotSettled(page);
  await expect(page.locator('.verdict')).toBeVisible();
  expect(errors).toEqual([]);
});
