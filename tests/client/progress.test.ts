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
import { shotOf } from '../../src/client/state/selectors';
import { restoreReceipts } from '../../src/client/state/useGame';
import { ringFor } from '../../src/domain/placement';
import { fromPosition } from '../../src/domain/scale';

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

  it('a receipt saved before normalized-v2 (errorDecades only, no distance or scoringVersion) still loads and renders', () => {
    // Shape of a score as the API returned it before this change shipped.
    const legacyStore = {
      schemaVersion: 2,
      stats: { streak: 2, best: 480, played: 5, last: '2026-12-10' },
      days: {
        '2026-12-10': {
          completed: true,
          receipts: [
            {
              ref: { mode: 'daily', key: '2026-12-10' },
              questionId: 'bones',
              guess: { value: 300, system: 'metric', outsideRuler: false },
              truth: { metric: 206 },
              fact: { metric: 'x' },
              crowd: { metric: { median: 250, lo: 150, hi: 350 } },
              // 0.05 decades off truth: comfortably inside the red ring both rounded and unrounded, so this
              // isn't sensitive to the rounding-boundary disagreement `domain/placement.ts#roundingNote` documents.
              score: { accuracy: 84, bonus: 0, total: 84, errorDecades: 0.05, crowdErrorDecades: 0.08 },
            },
          ],
        },
      },
    };
    const storage = { getItem: () => JSON.stringify(legacyStore) };
    const loaded = loadProgress(storage);
    expect(loaded.stats.played).toBe(5);
    const receipt = loaded.days['2026-12-10']?.receipts[0];
    if (!receipt) throw new Error('legacy receipt did not survive loadProgress');
    const shot = shotOf(receipt);
    expect(shot.accuracy).toBeCloseTo(84.09, 1);
    expect(ringFor(shot.accuracy)).toBe(ringFor(receipt.score.accuracy));
  });
});

describe('restoring a day', () => {
  it('keeps only receipts that match this puzzle, in order', async () => {
    const api = createGameApi(localTransport);
    const puzzle = await api.getDailyPuzzle('2026-12-20');
    const q = puzzle.questions[0];
    if (!q) throw new Error('no question');
    const first = await api.submitGuess(puzzle.ref, {
      questionId: q.id,
      guess: { value: fromPosition(0.5, q.presentations.metric.ruler), system: 'metric' },
    });
    const wrongSecond = { ...first, questionId: 'not-in-puzzle' };
    expect(restoreReceipts(puzzle, [first, wrongSecond])).toEqual([first]);
    expect(restoreReceipts(puzzle, [])).toEqual([]);
  });
});
