import { describe, expect, it } from 'vitest';
import { createGameApi } from '../../src/client/api/gameApi';
import { localTransport } from '../../src/client/api/transports';
import {
  emptyProgress,
  liveStreak,
  loadProgress,
  recordCompletion,
  saveProgress,
} from '../../src/client/state/progress';
import { restoreReceipts } from '../../src/client/state/useGame';

describe('streaks and stats', () => {
  it('consecutive days increment', () => {
    let s = emptyProgress();
    s = recordCompletion(s, '2026-12-16', 400);
    s = recordCompletion(s, '2026-12-17', 300);
    s = recordCompletion(s, '2026-12-18', 500);
    expect(s.stats).toMatchObject({ streak: 3, best: 500, played: 3 });
  });
  it('a gap resets to 1', () => {
    let s = emptyProgress();
    s = recordCompletion(s, '2026-12-16', 400);
    s = recordCompletion(s, '2026-12-19', 400);
    expect(s.stats.streak).toBe(1);
  });
  it('crosses month and year boundaries', () => {
    let s = emptyProgress();
    s = recordCompletion(s, '2026-12-31', 100);
    s = recordCompletion(s, '2027-01-01', 100);
    expect(s.stats.streak).toBe(2);
  });
  it('the streak shows only if the last completion was today or yesterday', () => {
    let s = emptyProgress();
    s = recordCompletion(s, '2026-12-19', 100);
    expect(liveStreak(s, '2026-12-20')).toBe(1);
    expect(liveStreak(s, '2026-12-21')).toBe(0);
  });
});

describe('local storage', () => {
  it('round-trips a store', () => {
    const data = new Map<string, string>();
    const storage = {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
    };
    const s = recordCompletion(emptyProgress(), '2026-12-16', 300);
    saveProgress(s, storage);
    expect(loadProgress(storage).stats.played).toBe(1);
  });
  it('ignores a corrupt or old store and starts clean', () => {
    const storage = { getItem: () => '{"schemaVersion":1}' };
    expect(loadProgress(storage)).toEqual(emptyProgress());
  });
  it('still works when storage is unavailable', () => {
    expect(loadProgress(undefined)).toEqual(emptyProgress());
  });
});

describe('restoring a day', () => {
  it('keeps only receipts that match this puzzle, in order', async () => {
    const api = createGameApi(localTransport);
    const puzzle = await api.getDailyPuzzle('2026-12-20');
    const first = await api.submitGuess(puzzle.ref, {
      questionId: puzzle.questions[0]?.id ?? '',
      guess: { value: 100, system: 'metric' },
    });
    const wrongSecond = { ...first, questionId: 'not-in-puzzle' };
    expect(restoreReceipts(puzzle, [first, wrongSecond])).toEqual([first]);
    expect(restoreReceipts(puzzle, [])).toEqual([]);
  });
});
