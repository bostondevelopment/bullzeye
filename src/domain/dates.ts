const keyFor = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Local date key (YYYY-MM-DD), offset in days. Uses noon to stay clear of DST edges. */
export function dayKey(offset = 0, now = new Date()): string {
  const d = new Date(now);
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + offset);
  return keyFor(d);
}

export function shiftKey(key: string, days: number): string {
  const [y, m, d] = key.split('-').map(Number) as [number, number, number];
  return keyFor(new Date(y, m - 1, d + days, 12));
}

export const isDateKey = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

/** Puzzle No. 1 is 2026-12-16. Computed in UTC to avoid DST drift. */
export function puzzleNo(key: string): number {
  const [y, m, d] = key.split('-').map(Number) as [number, number, number];
  return Math.floor((Date.UTC(y, m - 1, d) - Date.UTC(2026, 11, 16)) / 864e5) + 1;
}

export function niceDate(key: string): string {
  const [y, m, d] = key.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}
