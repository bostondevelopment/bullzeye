import { RIG, type Theme } from './rigData';

const URLS = import.meta.glob<string>('../../../src/client/shot/art/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
});

export function urlOf(file: string): string {
  const url = URLS[`../../../src/client/shot/art/${file}`];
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

/** Loads the art for one theme. Rejects if any file fails, because a half-drawn bull is worse than the plain target. */
export async function loadArt(theme: Theme): Promise<void> {
  const files = new Set(
    Object.values(RIG.parts)
      .filter((p) => !p.theme || p.theme === theme)
      .map((p) => p.file),
  );
  await Promise.all([...files].map((f) => loadImage(urlOf(f))));
}
