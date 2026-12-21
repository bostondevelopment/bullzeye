import type { Store, Sys } from '../types';
import { shiftKey } from './dates';

export const emptyStore = (): Store => ({ stats: { streak: 0, best: 0, played: 0, last: '' }, days: {} });

/** Streak shown only if the last completion was today or yesterday. */
export function liveStreak(store: Store, today: string): number {
  const l = store.stats.last;
  return l === today || l === shiftKey(today, -1) ? store.stats.streak : 0;
}

/** Records a guess for a daily puzzle. Finalises stats exactly once, when the fifth guess lands. */
export function recordDaily(store: Store, dayKeyStr: string, guesses: number[], total: number, n = 5, sysOf?: Sys[]): void {
  const day = (store.days[dayKeyStr] ||= { guesses: [] });
  day.guesses = guesses.slice();
  if (sysOf) day.sys = sysOf.slice();
  if (guesses.length === n && !day.done) {
    const s = store.stats;
    s.streak = s.last === shiftKey(dayKeyStr, -1) ? s.streak + 1 : s.last === dayKeyStr ? s.streak : 1;
    s.last = dayKeyStr;
    s.best = Math.max(s.best, total);
    s.played += 1;
    day.done = true;
  }
}
