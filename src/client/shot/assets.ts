import { RIG, type Theme } from './rigData';

const URLS = import.meta.glob<string>('./art/*.webp', { eager: true, query: '?url', import: 'default' });

export function urlOf(file: string): string {
  const url = URLS[`./art/${file}`];
  if (!url) throw new Error(`Missing art file ${file}`);
  return url;
}

/** Keeps each decoded image alive, so the scene never waits for it a second time. */
const cache = new Map<string, Promise<HTMLImageElement>>();

function loadImage(url: string): Promise<HTMLImageElement> {
  const hit = cache.get(url);
  if (hit) return hit;
  const p = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => {
      cache.delete(url); // a later question may try again
      reject(new Error(`Could not load ${url}`));
    };
    img.src = url;
  }).then(async (img) => {
    await img.decode().catch(() => undefined);
    return img;
  });
  cache.set(url, p);
  return p;
}

/**
 * Resolves true once every fidget sprite has decoded, false if any of them would not.
 *
 * The gestures are decoration over an idle that works without them, so a leg piece that will not
 * load must cost him a gesture and nothing else. `loadArt` therefore waits on the character but
 * only watches the fidget art, and the controller asks here before it tries to paw.
 */
/** Roles the character can do without: they are awaited apart and may simply never arrive. */
const SPARE = ['impatience', 'glance'] as const;
type Spare = (typeof SPARE)[number];

const spare: Record<Spare, Promise<boolean>> = {
  impatience: Promise.resolve(false),
  glance: Promise.resolve(false),
};

/** Whether the split legs and dust arrived, so he can scrape the dirt and stamp on a bullseye. */
export const fidgetArtReady = (): Promise<boolean> => spare.impatience;
/** Whether the turned head assemblies arrived, so the glance can be a real head turn. */
export const glanceArtReady = (): Promise<boolean> => spare.glance;

/** Loads the art for one theme. Rejects if any of the character fails, because a half-drawn bull is worse than the plain target. */
export async function loadArt(theme: Theme): Promise<void> {
  const wanted = Object.values(RIG.parts).filter((p) => !p.theme || p.theme === theme);
  const role = (p: (typeof wanted)[number]) => SPARE.find((r) => r === p.role);
  const core = new Set(wanted.filter((p) => !role(p)).map((p) => p.file));
  // Started together, awaited apart: the spare pieces download alongside the character rather
  // than after it, but only the character can hold the scene up or fail it.
  for (const r of SPARE) {
    const files = new Set(wanted.filter((p) => role(p) === r).map((p) => p.file));
    spare[r] = Promise.all([...files].map((f) => loadImage(urlOf(f))))
      .then(() => true)
      .catch(() => false);
  }
  await Promise.all([...core].map((f) => loadImage(urlOf(f))));
}
