import { describe, it, expect } from 'vitest';
import { emptyStore, recordDaily, liveStreak } from '../src/game/state';

const five = [1, 2, 3, 4, 5];
describe('streak', () => {
  it('consecutive days increment', () => {
    const s = emptyStore();
    recordDaily(s, '2026-12-16', five, 400);
    recordDaily(s, '2026-12-17', five, 300);
    recordDaily(s, '2026-12-18', five, 500);
    expect(s.stats.streak).toBe(3);
    expect(s.stats.best).toBe(500);
    expect(s.stats.played).toBe(3);
  });
  it('a gap resets to 1', () => {
    const s = emptyStore();
    recordDaily(s, '2026-12-16', five, 400);
    recordDaily(s, '2026-12-19', five, 400);
    expect(s.stats.streak).toBe(1);
  });
  it('works across month and year boundaries', () => {
    const s = emptyStore();
    recordDaily(s, '2026-12-31', five, 100);
    recordDaily(s, '2027-01-01', five, 100);
    expect(s.stats.streak).toBe(2);
  });
  it('same day twice does not double-count', () => {
    const s = emptyStore();
    recordDaily(s, '2026-12-16', five, 400);
    recordDaily(s, '2026-12-16', five, 600);
    expect(s.stats.played).toBe(1);
    expect(s.stats.streak).toBe(1);
    expect(s.stats.best).toBe(400);
  });
  it('partial progress saves guesses without finalising', () => {
    const s = emptyStore();
    recordDaily(s, '2026-12-16', [1, 2], 0);
    expect(s.days['2026-12-16'].guesses).toEqual([1, 2]);
    expect(s.stats.played).toBe(0);
    expect(s.days['2026-12-16'].done).toBeUndefined();
  });
  it('shown streak is 0 once a day is missed', () => {
    const s = emptyStore();
    recordDaily(s, '2026-12-16', five, 400);
    expect(liveStreak(s, '2026-12-16')).toBe(1);
    expect(liveStreak(s, '2026-12-17')).toBe(1);
    expect(liveStreak(s, '2026-12-18')).toBe(0);
  });
});
