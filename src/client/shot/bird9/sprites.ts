/**
 * Getting the bird's pictures onto the page, without ever making the game wait for them.
 *
 * There are 68 sprites and about a megabyte of them. Loading the lot before the first question
 * would be absurd for a bird that spends most of its time sitting still, so they come in groups:
 * the perched pose is wanted immediately, the departure while the player is still reading, the
 * arrival only once the arrow is away. A group that has not arrived yet simply does not play --
 * the caller falls back and the game carries on, because a bird is scenery and scoring is not.
 */

import { FRAMES, type Frame } from './frames';

const URLS = import.meta.glob<string>('../art/bird9/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
});

export function urlOf(f: Frame): string {
  const url = URLS[`../art/bird9/${f.file}`];
  if (!url) throw new Error(`Missing bird sprite ${f.file}`);
  return url;
}

const images = new Map<string, HTMLImageElement>();
const pending = new Map<string, Promise<HTMLImageElement | null>>();
const failed = new Set<string>();

/**
 * Fetches one sprite. A failure is remembered rather than retried on every frame: a sprite that
 * 404s should cost one request, not one per repaint.
 */
function load(key: string): Promise<HTMLImageElement | null> {
  const have = images.get(key);
  if (have) return Promise.resolve(have);
  if (failed.has(key)) return Promise.resolve(null);
  const already = pending.get(key);
  if (already) return already;

  const f = FRAMES[key];
  if (!f) {
    failed.add(key);
    return Promise.resolve(null);
  }
  const p = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = urlOf(f);
  })
    .then(async (img) => {
      if (!img) {
        failed.add(key);
        return null;
      }
      await img.decode().catch(() => undefined);
      images.set(key, img);
      return img;
    })
    .finally(() => pending.delete(key));
  pending.set(key, p);
  return p;
}

/** The sprite if it is already decoded, else null. Never starts a fetch: safe inside a paint. */
export function ready(key: string): HTMLImageElement | null {
  return images.get(key) ?? null;
}

/** True once every frame in `keys` can be drawn. */
export function allReady(keys: readonly string[]): boolean {
  return keys.every((k) => images.has(k));
}

/** True if any frame in `keys` is known to be unfetchable, so a caller can fall back for good. */
export function anyFailed(keys: readonly string[]): boolean {
  return keys.some((k) => failed.has(k));
}

/**
 * Asks for a group of frames. Resolves when they are all either decoded or known to have failed,
 * and never rejects: a caller is meant to check `allReady` and decide, not to catch.
 */
export async function warm(keys: readonly string[]): Promise<void> {
  await Promise.all(keys.map(load));
}

/** For tests and the lab: forget everything, so a run starts from a known state. */
export function reset(): void {
  images.clear();
  pending.clear();
  failed.clear();
}

/** What has been fetched so far, for the lab's readout. */
export function stats(): { loaded: number; failed: number; inFlight: number; total: number } {
  return {
    loaded: images.size,
    failed: failed.size,
    inFlight: pending.size,
    total: Object.keys(FRAMES).length,
  };
}
