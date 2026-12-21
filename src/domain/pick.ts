import { rngFor } from './rng';

/** Seeded Fisher-Yates shuffle. Takes the first `n` ids. Same key, same ids. */
export function pickIds(ids: readonly string[], key: string, n: number): string[] {
  const r = rngFor(`pick|${key}`);
  const a = ids.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j] as string, a[i] as string];
  }
  return a.slice(0, n);
}
