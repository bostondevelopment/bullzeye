import { useCallback, useEffect, useReducer, useRef, useState } from 'preact/hooks';
import type { GuessReceipt, PuzzleDTO, PuzzleMode } from '../../contracts/api';
import type { UnitSystem } from '../../contracts/banks';
import { ApiError } from '../../contracts/errors';
import { dayKey } from '../../domain/dates';
import type { GameApi } from '../api/gameApi';
import {
  liveStreak,
  loadProgress,
  loadSystem,
  PROGRESS_KEY,
  type ProgressStore,
  recordCompletion,
  type Stats,
  saveProgress,
  saveSystem,
} from './progress';
import { type Action, currentQuestion, type GameState, gameReducer, initialState, totalOf } from './reducer';

export interface GameController {
  state: GameState;
  stats: Stats;
  streak: number;
  today: string;
  start(mode: PuzzleMode): void;
  /** The resume gate's Continue button: opens the question `ready` is waiting on. */
  begin(): void;
  setSystem(system: UnitSystem): void;
  setSlider(position: number): void;
  setTyped(value: number): void;
  lockIn(): void;
  next(): void;
}

/** Owns the game: loads puzzles, submits guesses, keeps progress. Components only call these methods. */
export function useGame(api: GameApi): GameController {
  const [state, render] = useReducer(gameReducer, initialState, (s) => ({ ...s, system: loadSystem() }));
  const [progress, setProgress] = useState<ProgressStore>(() => loadProgress());
  const latest = useRef({ state, progress });
  latest.current = { state, progress };
  // Keeps `latest` current between renders: typing a number and pressing Enter commits it and locks it in one event.
  const dispatch = useCallback((action: Action) => {
    latest.current = { ...latest.current, state: gameReducer(latest.current.state, action) };
    render(action);
  }, []);

  const load = useCallback(
    async (mode: PuzzleMode, auto: boolean) => {
      dispatch({ type: 'loading', mode });
      try {
        const rules = latest.current.state.rules ?? (await api.getScoringRules());
        const today = dayKey(0);
        const puzzle = mode === 'daily' ? await api.getDailyPuzzle(today) : await api.getPracticePuzzle(newSeed());
        const saved = mode === 'daily' ? (latest.current.progress.days[today]?.receipts ?? []) : [];
        dispatch({ type: 'loaded', puzzle, rules, receipts: restoreReceipts(puzzle, saved), auto });
      } catch (err) {
        dispatch({ type: 'failed', message: messageOf(err) });
      }
    },
    [api, dispatch],
  );

  // A fresh day with nothing saved stays on the intro screen, untouched, until the player picks
  // Start or Practice. One already under way (or finished) loads quietly in the background, so
  // reopening the tab lands on the resume gate or the summary rather than the bare intro.
  useEffect(() => {
    const today = dayKey(0);
    if ((latest.current.progress.days[today]?.receipts.length ?? 0) > 0) void load('daily', true);
  }, [load]);

  // Keeps stats/streak live if the daily is also open, or finished, in another tab.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === PROGRESS_KEY) setProgress(loadProgress());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const lockIn = useCallback(async () => {
    const { state: s } = latest.current;
    const q = currentQuestion(s);
    if (!q || !s.estimate || !s.puzzle || s.submitting) return;
    dispatch({ type: 'submitting' });
    try {
      const receipt: GuessReceipt = await api.submitGuess(s.puzzle.ref, {
        questionId: q.id,
        guess: { value: s.estimate.value, system: s.estimate.system },
      });
      dispatch({ type: 'received', receipt });
      if (s.mode === 'daily') persistDay(s.puzzle, [...s.receipts, receipt], setProgress);
    } catch (err) {
      dispatch({ type: 'submitFailed', message: messageOf(err) });
    }
  }, [api, dispatch]);

  const today = dayKey(0);
  return {
    state,
    stats: progress.stats,
    streak: liveStreak(progress, today),
    today,
    start: (mode) => void load(mode, false),
    begin: () => dispatch({ type: 'begin' }),
    setSystem: (system) => {
      saveSystem(system);
      dispatch({ type: 'setSystem', system });
    },
    setSlider: (position) => dispatch({ type: 'setSlider', position }),
    setTyped: (value) => dispatch({ type: 'setTyped', value }),
    lockIn: () => void lockIn(),
    next: () => dispatch({ type: 'next' }),
  };
}

/**
 * Saves the day's receipts. Records the completion once, when the fifth lands.
 * Reads the latest saved store fresh rather than trusting React state, so finishing the same
 * daily in two tabs at once can't double-count `played` — each save sees the other's write.
 */
function persistDay(
  puzzle: PuzzleDTO,
  receipts: GuessReceipt[],
  setProgress: (fn: (p: ProgressStore) => ProgressStore) => void,
) {
  const key = puzzle.ref.key;
  const completed = receipts.length >= puzzle.questions.length;
  setProgress(() => {
    const fresh = loadProgress();
    const wasCompleted = fresh.days[key]?.completed ?? false;
    let next: ProgressStore = { ...fresh, days: { ...fresh.days, [key]: { receipts, completed } } };
    if (completed && !wasCompleted) next = recordCompletion(next, key, totalOf(receipts));
    saveProgress(next);
    return next;
  });
}

/** Keeps saved receipts only if they match this puzzle, in order. Anything else starts the day afresh. */
export function restoreReceipts(puzzle: PuzzleDTO, saved: GuessReceipt[]): GuessReceipt[] {
  const out: GuessReceipt[] = [];
  for (let i = 0; i < saved.length && i < puzzle.questions.length; i++) {
    const r = saved[i];
    if (!r || r.questionId !== puzzle.questions[i]?.id || r.ref.key !== puzzle.ref.key) break;
    out.push(r);
  }
  return out;
}

export function messageOf(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  return 'Something went wrong. Check your connection and try again.';
}

const newSeed = () => `${Math.random().toString(36).slice(2, 10).padEnd(8, '0')}`;
