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

/**
 * Like pickIds, but takes at most one question per category family (the part of the category before the dot),
 * so a puzzle never holds two mountains, or a mountain and a river. A question with no category is a family of
 * its own. If there are fewer families than `n`, the rest are filled in shuffle order.
 */
export function pickVaried(
  questions: readonly { id: string; category?: string | undefined }[],
  key: string,
  n: number,
): string[] {
  const familyOf = new Map(questions.map((q) => [q.id, q.category?.split('.')[0] ?? q.id]));
  const order = pickIds([...familyOf.keys()], key, familyOf.size);
  const used = new Set<string>();
  const varied = order.filter((id) => {
    const family = familyOf.get(id) as string;
    if (used.has(family)) return false;
    used.add(family);
    return true;
  });
  const rest = order.filter((id) => !varied.includes(id));
  return [...varied, ...rest].slice(0, n);
}
